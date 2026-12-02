from django.urls import path
from . import views

urlpatterns = [
    path("session", views.session),
    path("organizer/register", views.register_organizer),
    path("organizer/login", views.login_organizer),
    path("organizer/logout", views.logout_organizer),
]
