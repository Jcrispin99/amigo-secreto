from unicodedata import normalize
from django import forms
from django.core.exceptions import ValidationError
from django.utils.text import format_lazy
from django.utils.translation import gettext_lazy as _
from business.forms import NameField, validated
from business.models import CURRENCY_CHOICES, Event, REVEALS, THEMES
from .models import DrawRule
from .pins import DIGITS

BAD_LINK = _("El enlace de invitación no es válido. Pide uno nuevo al organizador.")


def pin_field(label):
    problem = format_lazy(_("Ingresa exactamente {digits} números."), digits=DIGITS)
    return forms.RegexField(rf"\A[0-9]{{{DIGITS}}}\Z", label=label, error_messages={"invalid": problem})


class CodeField(forms.RegexField):
    """A worker code or a nickname. Capitals, spaces and letter variants do not matter, so it has one stored form."""

    def __init__(self, **options):
        super().__init__(r"\A[\w.-]+\Z", error_messages={"invalid": _("Usa solo letras, números, punto o guion.")}, **options)

    def to_python(self, value):
        return "".join(normalize("NFKC", super().to_python(value)).upper().split())


class InvitationForm(forms.Form):
    invite = forms.CharField(label=_("Enlace"), max_length=40, error_messages={"required": BAD_LINK})

    def clean_invite(self):
        event = Event.objects.select_related("organization").filter(invite_code=self.cleaned_data["invite"]).first()
        if event is None:
            raise ValidationError(BAD_LINK)
        return event


class EntryForm(InvitationForm):
    code = CodeField(label=_("Código"), max_length=30)
    pin = pin_field(_("Clave"))


class RegisterForm(EntryForm):
    first_name = NameField(label=_("Nombres"), max_length=80)
    last_name = NameField(label=_("Apellidos"), max_length=80)


class ChangePinForm(forms.Form):
    current_pin = pin_field(_("Clave actual"))
    pin = pin_field(_("Clave"))


class ParticipantForm(forms.Form):
    id = forms.IntegerField(label=_("Participante"), min_value=1)


class RuleForm(forms.Form):
    kind = forms.ChoiceField(label=_("Regla"), choices=DrawRule.KINDS)
    giver_id = forms.IntegerField(label=_("Primera persona"), min_value=1)
    receiver_id = forms.IntegerField(label=_("Segunda persona"), min_value=1)


class RecordForm(forms.Form):
    id = forms.IntegerField(label=_("Registro"), min_value=1)


class CategoryForm(forms.Form):
    title = NameField(label=_("Categoría"), max_length=80)


class VoteForm(forms.Form):
    category_id = forms.IntegerField(label=_("Categoría"), min_value=1)
    nominee_id = forms.IntegerField(label=_("Persona"), min_value=1)


class OrderForm(forms.Form):
    reference = forms.CharField(label=_("Pago"), max_length=40)


class PaymentForm(OrderForm):
    approved = forms.BooleanField(required=False)


class ApprovalForm(ParticipantForm):
    approved = forms.BooleanField(required=False)


class RegistrationForm(forms.Form):
    open = forms.BooleanField(required=False)


class SettingsForm(forms.Form):
    name = NameField(label=_("Nombre"), max_length=100)
    exchange_date = forms.DateField(label=_("Fecha"), required=False)
    budget = forms.DecimalField(label=_("Presupuesto"), max_digits=8, decimal_places=2, min_value=0)
    currency = forms.ChoiceField(label=_("Moneda"), choices=CURRENCY_CHOICES)


class PresentationForm(forms.Form):
    theme = forms.ChoiceField(label=_("Diseño"), choices=THEMES)
    reveal = forms.ChoiceField(label=_("Sorpresa"), choices=REVEALS)
    welcome = forms.CharField(label=_("Mensaje"), max_length=160, required=False)


class ImageForm(forms.Form):
    name = forms.RegexField(r"\A[0-9a-f]{32}\.webp\Z", label=_("Imagen"))


class GiftForm(forms.Form):
    title = forms.CharField(label=_("Regalo"), max_length=100)
    description = forms.CharField(label=_("Detalles"), max_length=300, required=False)
    url = forms.URLField(label=_("Enlace"), max_length=1000, required=False, assume_scheme="https")
    price = forms.DecimalField(label=_("Monto"), max_digits=8, decimal_places=2, min_value=0, required=False)
    remove_image = forms.BooleanField(required=False)

    def clean_url(self):
        url = self.cleaned_data["url"]
        if url and not url.startswith(("https://", "http://")):
            raise ValidationError(_("Usa un enlace http o https."))
        return url


def invited(form_type, data):
    """The event always comes from the invitation, apart from the rest of the form."""
    values = validated(form_type, data)
    return values.pop("invite"), values
