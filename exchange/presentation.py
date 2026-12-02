from urllib.parse import urlencode
from django.db.models import Count, Exists, OuterRef
from business.models import CURRENCIES
from .billing import billing_data
from .gifts import FOLDER
from .models import Assignment, DraftPair, DrawRule, Participant


def event_data(event):
    return {"name": event.name, "business": event.organization.name, "date": event.exchange_date, "budget": str(event.budget),
            "currency": event.currency, "registration": event.registration}


def invitation_data(event):
    return {"business": event.organization.name, "event": event.name, "registration": event.registration}


def person(participant):
    return {"id": participant.pk, "name": participant.name}


def image_url(image):
    return "/api/participant/gift-image?" + urlencode({"name": image.name.removeprefix(FOLDER)}) if image else None


def gift_list(participant):
    return [{"slot": gift.slot, "title": gift.title, "description": gift.description, "url": gift.url, "price": gift.price,
             "image": image_url(gift.image)} for gift in participant.gifts.all()]


def recipient_data(participant):
    assignment = Assignment.objects.filter(giver=participant).select_related("receiver").first()
    return assignment and {**person(assignment.receiver), "gifts": gift_list(assignment.receiver)}


def colleagues(participant):
    """Whoever has the link can register, so names are shown only after approval."""
    if not participant.approved:
        return []
    return [{**person(other), "approved": other.approved} for other in Participant.objects.order_by("pk")]


def participant_state(event, participant):
    return {"event": event_data(event), "invite": event.invite_code,
            "me": {**person(participant), "approved": participant.approved, "must_change_pin": participant.pin_temporary},
            "gifts": gift_list(participant), "recipient": recipient_data(participant), "participants": colleagues(participant)}


def roster_data():
    drawn = Exists(Assignment.objects.filter(giver=OuterRef("pk")))
    people = Participant.objects.annotate(gift_count=Count("gifts"), drawn=drawn).order_by("pk")
    return [{**person(p), "code": p.code, "approved": p.approved, "gift_count": p.gift_count, "drawn": p.drawn} for p in people]


def pair(row):
    return {"giver": person(row.giver), "receiver": person(row.receiver)}


def organizer_state(event):
    people = ("giver", "receiver")
    return {"event": event_data(event), "invite": event.invite_code, "currencies": CURRENCIES, "roster": roster_data(),
            "billing": billing_data(event),
            "rules": [{"id": rule.pk, "kind": rule.kind, **pair(rule)} for rule in DrawRule.objects.select_related(*people)],
            "draft": [pair(row) for row in DraftPair.objects.select_related(*people)]}
