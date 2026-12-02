from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.test import SimpleTestCase, TestCase, override_settings
from business.models import Event, Order, Organization
from business.tests.api import THREE_PLANS
from business.payments import PLANS, Plan, checkout, free_people, plan_for, quote, settle


class PriceTests(SimpleTestCase):
    """What is offered today: free as a way to be known, and one cheap Pro plan."""

    def test_teams_of_up_to_twenty_are_free_and_pro_reaches_a_hundred(self):
        self.assertEqual(PLANS, [Plan(20, 0), Plan(100, 19)])
        self.assertEqual(free_people(), 20)


@THREE_PLANS
class PlanTests(SimpleTestCase):
    def test_the_smallest_plan_that_fits_is_chosen(self):
        chosen = {people: plan_for(people).people for people in (1, 5, 6, 30, 31, 100)}
        self.assertEqual(chosen, {1: 5, 5: 5, 6: 30, 30: 30, 31: 100, 100: 100})

    def test_bigger_groups_are_asked_to_write(self):
        with self.assertRaisesMessage(ValidationError, "más de 100 personas"):
            plan_for(101)


@THREE_PLANS
@override_settings(TEST_PAYMENTS=True)
class OrderTests(TestCase):
    def setUp(self):
        self.event = self.new_event("Panadería")

    def new_event(self, name):
        return Event.objects.create(organization=Organization.objects.create(name=name), name="Navidad")

    def pay(self, people, event=None):
        return settle(event or self.event, checkout(event or self.event, people).reference, True)

    def test_small_groups_owe_nothing(self):
        self.assertIsNone(quote(self.event, 5))
        with self.assertRaisesMessage(ValidationError, "no tiene pagos pendientes"):
            checkout(self.event, 5)

    def test_an_order_has_the_price_of_its_plan_and_an_unguessable_reference(self):
        order = checkout(self.event, 6)
        self.assertEqual((order.people, order.amount, order.currency, order.status, order.method), (30, Decimal(49), "PEN", "pending", "test"))
        self.assertGreaterEqual(len(order.reference), 20)

    def test_paying_covers_the_whole_plan(self):
        self.assertEqual(self.pay(6).status, "paid")
        self.assertIsNone(quote(self.event, 30))
        self.assertIsNotNone(quote(self.event, 31))

    def test_growing_only_costs_the_difference(self):
        self.pay(6)
        self.assertEqual(checkout(self.event, 31).amount, Decimal(50))

    def test_asking_again_gives_the_same_pending_order(self):
        self.assertEqual(checkout(self.event, 6), checkout(self.event, 20))
        self.assertEqual(Order.objects.count(), 1)

    def test_a_different_price_replaces_the_pending_order(self):
        old = checkout(self.event, 6)
        new = checkout(self.event, 31)
        self.assertEqual(Order.objects.get(pk=old.pk).status, "cancelled")
        with self.assertRaisesMessage(ValidationError, "ya no está vigente"):
            settle(self.event, old.reference, True)
        self.assertEqual(settle(self.event, new.reference, True).status, "paid")

    def test_approving_twice_charges_and_activates_once(self):
        order = checkout(self.event, 6)
        first = settle(self.event, order.reference, True)
        second = settle(self.event, order.reference, True)
        self.assertEqual((second.status, second.paid_at), ("paid", first.paid_at))
        self.assertEqual(Order.objects.filter(status="paid").count(), 1)

    def test_a_paid_order_is_not_undone_by_a_late_rejection(self):
        order = checkout(self.event, 6)
        settle(self.event, order.reference, True)
        self.assertEqual(settle(self.event, order.reference, False).status, "paid")

    def test_a_rejected_payment_unlocks_nothing_and_can_be_tried_again(self):
        order = settle(self.event, checkout(self.event, 6).reference, False)
        self.assertEqual((order.status, order.paid_at), ("rejected", None))
        self.assertIsNotNone(quote(self.event, 6))
        with self.assertRaisesMessage(ValidationError, "ya no está vigente"):
            settle(self.event, order.reference, True)
        self.assertEqual(self.pay(6).status, "paid")

    def test_one_event_does_not_pay_for_another(self):
        other = self.new_event("Gimnasio")
        order = checkout(self.event, 6)
        with self.assertRaises(Order.DoesNotExist):
            settle(other, order.reference, True)
        self.pay(6)
        self.assertIsNotNone(quote(other, 6))

    def test_test_payments_never_count_when_they_are_off(self):
        order = checkout(self.event, 6)
        self.pay(6)
        with override_settings(TEST_PAYMENTS=False):
            self.assertEqual(quote(self.event, 6).price, 49)
            with self.assertRaisesMessage(ValidationError, "todavía no está disponible"):
                checkout(self.event, 6)
            with self.assertRaisesMessage(ValidationError, "todavía no está disponible"):
                settle(self.event, order.reference, True)

    def test_the_database_keeps_one_pending_order_per_event(self):
        checkout(self.event, 6)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Order.objects.create(event=self.event, people=30, amount=49, method="test")
