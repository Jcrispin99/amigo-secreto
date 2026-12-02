"""What an event costs and whether it is paid. A real payment company will call settle the same way the test page does."""
from dataclasses import dataclass
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from .http import require
from .models import Order

CURRENCY = "PEN"
UNAVAILABLE = _("El pago todavía no está disponible.")


@dataclass(frozen=True)
class Plan:
    people: int
    price: int


PLANS = [Plan(20, 0), Plan(100, 19)]  # free so teams get to know Ikoodev; Pro for the big ones


def free_people():
    return PLANS[0].people


def too_big(people):
    return people > PLANS[-1].people


def plan_for(people):
    require(not too_big(people), _("Son más de {people} personas. Escríbenos para darte un precio.").format(people=PLANS[-1].people))
    return next(plan for plan in PLANS if people <= plan.people)


def methods():
    """Payments made while testing stop counting when tests are turned off."""
    return ["test"] if settings.TEST_PAYMENTS else []


def paid_orders(event):
    return Order.objects.filter(event=event, status="paid", method__in=methods())


def quote(event, people):
    """The plan still to be paid for this many people, or None."""
    plan = plan_for(people)
    covered = plan.price == 0 or paid_orders(event).filter(people__gte=plan.people).exists()
    return None if covered else plan


def amount_due(event, plan):
    """A bigger plan only costs the difference."""
    return plan.price - sum(order.amount for order in paid_orders(event))


@transaction.atomic
def checkout(event, people):
    """Ask to pay. Asking again returns the same pending order while its price holds."""
    require(methods(), UNAVAILABLE)
    plan = quote(event, people)
    require(plan is not None, _("Este evento no tiene pagos pendientes."))
    terms = {"people": plan.people, "amount": amount_due(event, plan), "currency": CURRENCY, "method": methods()[0]}
    pending = Order.objects.select_for_update().filter(event=event, status="pending")
    pending.exclude(**terms).update(status="cancelled")
    return pending.first() or Order.objects.create(event=event, **terms)


@transaction.atomic
def settle(event, reference, approved):
    """Record the result of a payment. Repeating it changes nothing: the first result stays."""
    order = Order.objects.select_for_update().get(event=event, reference=reference)
    require(order.method in methods(), UNAVAILABLE)
    if order.status == "paid":
        return order
    require(order.status == "pending", _("Este pago ya no está vigente. Vuelve al panel y empieza otro."))
    order.status, order.paid_at = ("paid", timezone.now()) if approved else ("rejected", None)
    order.save(update_fields=["status", "paid_at"])
    return order
