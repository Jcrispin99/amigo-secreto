from django.urls import path
from . import views

urlpatterns = [
    path("invitation", views.invitation),
    path("participant/register", views.register),
    path("participant/login", views.login),
    path("participant/logout", views.logout),
    path("participant/state", views.state),
    path("participant/change-pin", views.change_pin),
    path("participant/gifts", views.save_gifts),
    path("participant/gift-image", views.gift_image),
    path("organizer/state", views.organizer),
    path("organizer/reset-pin", views.reset_pin),
    path("organizer/approve", views.approve),
    path("organizer/reject", views.reject),
    path("organizer/settings", views.settings),
    path("organizer/registration", views.registration),
    path("organizer/draw-preview", views.draw_preview),
    path("organizer/draw-publish", views.draw_publish),
    path("organizer/add-rule", views.add_rule),
    path("organizer/remove-rule", views.remove_rule),
    path("organizer/checkout", views.checkout),
    path("organizer/order", views.order),
    path("organizer/test-payment", views.test_payment),
]
