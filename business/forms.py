from django import forms
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.utils.translation import gettext_lazy as _
from .models import User


def validated(form_type, data):
    form = form_type(data)
    if not form.is_valid():
        raise ValidationError([f"{form.fields[field].label}: {' '.join(errors)}" for field, errors in form.errors.items()])
    return form.cleaned_data


class NameField(forms.CharField):
    def to_python(self, value):
        return " ".join(super().to_python(value).split())


class LoginForm(forms.Form):
    email = forms.EmailField(label=_("Correo"), max_length=254)
    password = forms.CharField(label=_("Contraseña"), strip=False, max_length=128)

    def clean_email(self):
        return self.cleaned_data["email"].lower()


class RegisterForm(LoginForm):
    business = NameField(label=_("Negocio"), max_length=120)

    def clean_email(self):
        email = super().clean_email()
        if User.objects.filter(email=email).exists():
            raise ValidationError(_("Este correo ya tiene una cuenta. Ingresa con tu contraseña."))
        return email

    def clean_password(self):
        password = self.cleaned_data["password"]
        validate_password(password, User(email=self.cleaned_data.get("email", "")))
        return password
