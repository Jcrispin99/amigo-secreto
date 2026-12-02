from .models import Participant


def event_data(event):
    return {"name": event.name, "business": event.organization.name, "date": event.exchange_date,
            "budget": str(event.budget), "registration": event.registration}


def invitation_data(event):
    return {"business": event.organization.name, "event": event.name, "registration": event.registration}


def participant_state(event, participant):
    return {"event": event_data(event),
            "me": {"name": participant.name, "approved": participant.approved, "must_change_pin": participant.pin_temporary}}


def roster_data():
    return [{"id": person.pk, "name": person.name, "document": person.document, "approved": person.approved}
            for person in Participant.objects.order_by("pk")]


def organizer_state(event):
    return {"event": event_data(event), "invite": event.invite_code, "roster": roster_data()}
