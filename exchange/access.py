"""Who is asking, and which event that opens. The event comes from the session, never from the browser's data."""
from functools import wraps
from django.core.exceptions import PermissionDenied
from django.middleware.csrf import rotate_token
from django.utils.crypto import constant_time_compare
from business.http import SignedOut, endpoint
from business.models import Event
from .models import Participant
from .scope import event_scope

KEY = "participant"


def enter(request, participant):
    request.session.cycle_key()
    rotate_token(request)
    request.session[KEY] = {"event": participant.event_id, "id": participant.pk, "stamp": participant.session_stamp}


def leave(request):
    request.session.pop(KEY, None)
    request.session.cycle_key()


def signed_in(saved):
    participant = Participant.objects.filter(pk=saved["id"]).first()
    if participant is None or not constant_time_compare(participant.session_stamp, saved["stamp"]):
        raise SignedOut
    return participant


def participant_endpoint(method="POST"):
    """The view runs with the event of the signed-in participant open."""
    def decorate(view):
        @wraps(view)
        def scoped(request, data):
            saved = request.session.get(KEY)
            if saved is None:
                raise SignedOut
            event = Event.objects.select_related("organization").get(pk=saved["event"])
            with event_scope(event):
                return view(request, data, event, signed_in(saved))
        return endpoint(method)(scoped)
    return decorate


def organized_event(user):
    if not user.is_authenticated:
        raise SignedOut
    event = Event.objects.select_related("organization").filter(organization__members=user).order_by("-pk").first()
    if event is None:
        raise PermissionDenied("Tu cuenta no organiza ningún evento.")
    return event


def organizer_endpoint(method="POST"):
    """The view runs with the newest event of the signed-in organizer open."""
    def decorate(view):
        @wraps(view)
        def scoped(request, data):
            event = organized_event(request.user)
            with event_scope(event):
                return view(request, data, event)
        return endpoint(method)(scoped)
    return decorate
