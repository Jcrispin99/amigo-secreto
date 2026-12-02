from django.http import FileResponse
from business.forms import validated
from business.http import endpoint, ok, refused
from business.models import Order
from business.payments import settle
from . import awards, billing, draw, forms, gifts, services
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


@participant_endpoint("GET", temporary_pin=True)
def state(request, data, event, participant):
    return ok(participant_state(event, participant))


@participant_endpoint(temporary_pin=True)
def change_pin(request, data, event, participant):
    participant, problem = services.change_pin(participant, **validated(forms.ChangePinForm, data))
    if problem:
        return refused(problem)
    enter(request, participant)
    return ok()


@participant_endpoint()
def save_gifts(request, data, event, participant):
    gifts.save_gifts(participant, data.get("gifts"), request.FILES)
    return ok()


@participant_endpoint("GET")
def gift_image(request, data, event, participant):
    image = gifts.visible_image(participant, **validated(forms.ImageForm, data))
    return FileResponse(image.open(), content_type="image/webp", headers={"Cache-Control": "private, max-age=3600"})


@participant_endpoint()
def propose(request, data, event, participant):
    awards.propose(event, participant, **validated(forms.CategoryForm, data))
    return ok()


@participant_endpoint()
def vote(request, data, event, participant):
    awards.vote(event, participant, **validated(forms.VoteForm, data))
    return ok()


@organizer_endpoint("GET")
def organizer(request, data, event):
    return ok(organizer_state(event))


@organizer_endpoint()
def reset_pin(request, data, event):
    return ok({"pin": services.reset_pin(**validated(forms.ParticipantForm, data))})


@organizer_endpoint()
def approve(request, data, event):
    services.approve_participant(event, **validated(forms.ApprovalForm, data))
    return ok()


@organizer_endpoint()
def reject(request, data, event):
    services.reject_participant(**validated(forms.ParticipantForm, data))
    return ok()


@organizer_endpoint()
def settings(request, data, event):
    services.change_event(event, **validated(forms.SettingsForm, data))
    return ok()


@organizer_endpoint()
def presentation(request, data, event):
    services.change_event(event, **validated(forms.PresentationForm, data))
    return ok()


@organizer_endpoint()
def registration(request, data, event):
    is_open = validated(forms.RegistrationForm, data)["open"]
    services.change_event(event, registration="open" if is_open else "closed")
    return ok()


@organizer_endpoint()
def draw_preview(request, data, event):
    billing.require_paid(event)
    draw.preview(event)
    return ok()


@organizer_endpoint()
def draw_publish(request, data, event):
    billing.require_paid(event)
    draw.publish(event)
    return ok()


@organizer_endpoint()
def add_rule(request, data, event):
    draw.add_rule(event, **validated(forms.RuleForm, data))
    return ok()


@organizer_endpoint()
def remove_rule(request, data, event):
    draw.remove_rule(**validated(forms.RecordForm, data))
    return ok()


@organizer_endpoint()
def add_category(request, data, event):
    awards.add_category(event, approved=True, **validated(forms.CategoryForm, data))
    return ok()


@organizer_endpoint()
def approve_category(request, data, event):
    awards.approve_category(event, **validated(forms.RecordForm, data))
    return ok()


@organizer_endpoint()
def remove_category(request, data, event):
    awards.remove_category(event, **validated(forms.RecordForm, data))
    return ok()


@organizer_endpoint()
def publish_awards(request, data, event):
    awards.publish(event)
    return ok()


@organizer_endpoint()
def checkout(request, data, event):
    return ok({"url": f"/pago/{billing.start_payment(event).reference}"})


@organizer_endpoint("GET")
def order(request, data, event):
    reference = validated(forms.OrderForm, data)["reference"]
    return ok(billing.order_data(Order.objects.get(event=event, reference=reference)))


@organizer_endpoint()
def test_payment(request, data, event):
    return ok({"status": settle(event, **validated(forms.PaymentForm, data)).status})
