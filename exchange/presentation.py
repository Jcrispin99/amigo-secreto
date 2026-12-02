def event_data(event):
    return {"name": event.name, "business": event.organization.name, "date": event.exchange_date,
            "budget": str(event.budget), "registration": event.registration}


def invitation_data(event):
    return {"business": event.organization.name, "event": event.name, "registration": event.registration}


def participant_state(event, participant):
    return {"event": event_data(event),
            "me": {"name": participant.name, "approved": participant.approved, "must_change_pin": participant.pin_temporary}}
