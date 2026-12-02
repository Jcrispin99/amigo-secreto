from django import forms
from django.core.exceptions import ValidationError
from business.forms import NameField, validated
from business.models import Event
from .pins import DIGITS

BAD_LINK = "El enlace de invitación no es válido. Pide uno nuevo al organizador."


def digits_field(label, amount):
    return forms.RegexField(regex=rf"\A[0-9]{{{amount}}}\Z", label=label, error_messages={"invalid": f"Ingresa exactamente {amount} números."})


class InvitationForm(forms.Form):
    invite = forms.CharField(label="Enlace", max_length=40, error_messages={"required": BAD_LINK})

    def clean_invite(self):
        event = Event.objects.select_related("organization").filter(invite_code=self.cleaned_data["invite"]).first()
        if event is None:
            raise ValidationError(BAD_LINK)
        return event


class EntryForm(InvitationForm):
    dni = digits_field("DNI", 8)
    pin = digits_field("Clave", DIGITS)


class RegisterForm(EntryForm):
    first_name = NameField(label="Nombres", max_length=80)
    last_name = NameField(label="Apellidos", max_length=80)


class ChangePinForm(forms.Form):
    current_pin = digits_field("Clave actual", DIGITS)
    pin = digits_field("Clave", DIGITS)


class ParticipantForm(forms.Form):
    id = forms.IntegerField(label="Participante", min_value=1)


def invited(form_type, data):
    """The event always comes from the invitation, apart from the rest of the form."""
    values = validated(form_type, data)
    return values.pop("invite"), values
