from business.forms import validated
from business.http import endpoint, ok, refused
from . import forms, services
from .access import enter, leave, organizer_endpoint, participant_endpoint
from .presentation import invitation_data, organizer_state, participant_state


@endpoint("GET")
def invitation(request, data):
    event, _ = forms.invited(forms.InvitationForm, data)
    return ok(invitation_data(event))


@endpoint()
def register(request, data):
    event, values = forms.invited(forms.RegisterForm, data)
    enter(request, services.register_participant(event, **values))
    return ok(status=201)


@endpoint()
def login(request, data):
    event, values = forms.invited(forms.EntryForm, data)
    enter(request, services.sign_in(event, **values))
    return ok()


@endpoint()
def logout(request, data):
    leave(request)
    return ok()


@participant_endpoint("GET")
def state(request, data, event, participant):
    return ok(participant_state(event, participant))


@participant_endpoint()
def change_pin(request, data, event, participant):
    participant, problem = services.change_pin(participant, **validated(forms.ChangePinForm, data))
    if problem:
        return refused(problem)
    enter(request, participant)
    return ok()


@organizer_endpoint("GET")
def organizer(request, data, event):
    return ok(organizer_state(event))


@organizer_endpoint()
def reset_pin(request, data, event):
    return ok({"pin": services.reset_pin(**validated(forms.ParticipantForm, data))})
