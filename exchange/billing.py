"""Joins the people of an event with what it costs."""
from django.conf import settings
from django.utils.translation import gettext_lazy as _
from business.http import require
from business.payments import CURRENCY, amount_due, checkout, free_people, quote, too_big
from .draw import ready_ids
from .models import Assignment


def people_to_pay():
    return Assignment.objects.count() + len(ready_ids())


def require_paid(event):
    people = people_to_pay()
    require(quote(event, people) is None, _("Para sortear a {people} personas primero realiza el pago.").format(people=people))


def start_payment(event):
    return checkout(event, people_to_pay())


def billing_data(event):
    people = people_to_pay()
    plan = None if too_big(people) else quote(event, people)
    due = plan and {"people": plan.people, "amount": f"{amount_due(event, plan):.2f}", "currency": CURRENCY}
    return {"people": people, "free": free_people(), "test": settings.TEST_PAYMENTS, "due": due, "too_big": too_big(people)}


def order_data(order):
    return {"business": order.event.organization.name, "event": order.event.name, "people": order.people, "amount": str(order.amount),
            "currency": order.currency, "status": order.status, "test": order.method == "test",
            "theme": order.event.theme}
