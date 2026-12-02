from unicodedata import normalize
from django import forms
from django.core.exceptions import ValidationError
from business.forms import NameField, validated
from business.models import Event
from .pins import DIGITS

BAD_LINK = "El enlace de invitación no es válido. Pide uno nuevo al organizador."


def pin_field(label):
    return forms.RegexField(regex=rf"\A[0-9]{{{DIGITS}}}\Z", label=label, error_messages={"invalid": f"Ingresa exactamente {DIGITS} números."})


class CodeField(forms.RegexField):
    """A worker code or a nickname. Capitals, spaces and letter variants do not matter, so it has one stored form."""

    def __init__(self, **options):
        super().__init__(r"\A[\w.-]+\Z", error_messages={"invalid": "Usa solo letras, números, punto o guion."}, **options)

    def to_python(self, value):
        return "".join(normalize("NFKC", super().to_python(value)).upper().split())


class InvitationForm(forms.Form):
    invite = forms.CharField(label="Enlace", max_length=40, error_messages={"required": BAD_LINK})

    def clean_invite(self):
        event = Event.objects.select_related("organization").filter(invite_code=self.cleaned_data["invite"]).first()
        if event is None:
            raise ValidationError(BAD_LINK)
        return event


class EntryForm(InvitationForm):
    code = CodeField(label="Código", max_length=30)
    pin = pin_field("Clave")


class RegisterForm(EntryForm):
    first_name = NameField(label="Nombres", max_length=80)
    last_name = NameField(label="Apellidos", max_length=80)


class ChangePinForm(forms.Form):
    current_pin = pin_field("Clave actual")
    pin = pin_field("Clave")


class ParticipantForm(forms.Form):
    id = forms.IntegerField(label="Participante", min_value=1)


def invited(form_type, data):
    """The event always comes from the invitation, apart from the rest of the form."""
    values = validated(form_type, data)
    return values.pop("invite"), values
