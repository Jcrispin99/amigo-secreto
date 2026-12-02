from django.contrib.auth import login, logout
from django.middleware.csrf import get_token
from . import services
from .forms import LoginForm, RegisterForm, validated
from .http import endpoint, ok
from .payments import free_people


@endpoint("GET")
def session(request, data):
    return ok({"csrfToken": get_token(request), "free_people": free_people()})


@endpoint()
def register_organizer(request, data):
    login(request, services.register_business(**validated(RegisterForm, data)))
    return ok(status=201)


@endpoint()
def login_organizer(request, data):
    login(request, services.sign_in(**validated(LoginForm, data)))
    return ok()


@endpoint()
def logout_organizer(request, data):
    logout(request)
    return ok()
