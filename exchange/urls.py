from django.urls import path
from . import views

urlpatterns = [
    path("invitation", views.invitation),
    path("participant/register", views.register),
    path("participant/login", views.login),
    path("participant/logout", views.logout),
    path("participant/state", views.state),
    path("participant/change-pin", views.change_pin),
    path("organizer/state", views.organizer),
    path("organizer/reset-pin", views.reset_pin),
]
