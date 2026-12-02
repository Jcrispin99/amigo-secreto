from unittest.mock import patch
from django.test import Client, override_settings
from business.models import Order
from business.tests.api import THREE_PLANS
from exchange.tests.test_draw_api import DrawCase


@THREE_PLANS
class PaymentTests(DrawCase):
    """Six people need the paid plan."""

    def setUp(self):
        super().setUp()
        for name in ("maria", "jose"):
            self.ready(name)

    def checkout(self):
        return self.assert_ok(self.organize("checkout"))["url"]

    def reference(self):
        return self.checkout().removeprefix("/pago/")

    def settle(self, reference, approved=True):
        return self.organize("test-payment", {"reference": reference, "approved": approved})

    def billing(self):
        return self.state()["billing"]

    def test_drawing_waits_for_the_payment(self):
        self.assert_refused(self.preview(), "Para sortear a 6 personas primero realiza el pago")
        self.assertEqual(self.draft(), {})
        self.assertEqual(self.assert_ok(self.settle(self.reference())), {"status": "paid"})
        self.assert_ok(self.preview())
        self.assert_ok(self.publish())

    def test_the_organizer_sees_what_is_owed_until_it_is_paid(self):
        self.assertEqual(self.billing(), {"people": 6, "free": 5, "test": True, "due": {"people": 30, "amount": "49.00", "currency": "PEN"}, "too_big": False})
        self.settle(self.reference())
        self.assertEqual(self.billing(), {"people": 6, "free": 5, "test": True, "due": None, "too_big": False})

    def test_the_payment_page_shows_the_order(self):
        reference = self.reference()
        order = self.assert_ok(self.get("organizer/order", self.organizer, reference=reference))
        self.assertEqual(order, {"business": "Panadería Sol", "event": self.event.name, "people": 30, "amount": "49.00",
                                 "currency": "PEN", "status": "pending", "test": True, "theme": "christmas"})

    def test_a_rejected_payment_keeps_the_draw_closed(self):
        self.assertEqual(self.assert_ok(self.settle(self.reference(), False)), {"status": "rejected"})
        self.assert_refused(self.preview(), "primero realiza el pago")

    def test_people_already_drawn_count_too(self):
        self.settle(self.reference())
        self.preview()
        self.publish()
        Order.objects.all().delete()
        self.assertEqual(self.billing()["people"], 6)

    def test_publishing_checks_the_payment_again(self):
        self.settle(self.reference())
        self.preview()
        Order.objects.all().delete()
        self.assert_refused(self.publish(), "primero realiza el pago")
        self.assertEqual(self.published(), {})

    def test_another_business_neither_sees_nor_pays_this_order(self):
        reference = self.reference()
        self.organizer = Client()
        self.business(self.organizer, email="otra@example.com")
        self.assert_refused(self.settle(reference), "No se encontró", 404)
        self.assert_refused(self.get("organizer/order", self.organizer, reference=reference), "No se encontró", 404)

    def test_participants_and_visitors_cannot_pay_or_approve(self):
        reference = self.reference()
        browser = Client()
        self.enter(browser, code="ana")
        for client in (browser, Client()):
            self.assert_refused(self.post("organizer/checkout", client=client), "Ingresa", 401)
            self.assert_refused(self.post("organizer/test-payment", {"reference": reference, "approved": True}, client), "Ingresa", 401)

    @override_settings(TEST_PAYMENTS=False)
    def test_without_test_payments_nothing_can_be_approved(self):
        order = Order.objects.create(event=self.event, people=30, amount=49, method="test")
        self.assert_refused(self.settle(order.reference), "todavía no está disponible")
        self.assert_refused(self.organize("checkout"), "todavía no está disponible")
        self.assertFalse(self.billing()["test"])

    def test_the_biggest_plan_is_still_offered_to_its_last_person(self):
        for people in (31, 100):
            with patch("exchange.billing.people_to_pay", return_value=people):
                self.assertEqual(self.billing(), {"people": people, "free": 5, "test": True, "too_big": False,
                                                  "due": {"people": 100, "amount": "99.00", "currency": "PEN"}})

    def test_a_group_bigger_than_every_plan_still_opens_the_panel(self):
        with patch("exchange.billing.people_to_pay", return_value=101):
            self.assertEqual(self.billing(), {"people": 101, "free": 5, "test": True, "due": None, "too_big": True})
            self.assert_refused(self.preview(), "más de 100 personas")


class FreeTests(DrawCase):
    def test_a_small_team_draws_without_paying(self):
        for number in range(16):
            self.ready(f"P{number}")
        self.assertEqual(self.state()["billing"], {"people": 20, "free": 20, "test": True, "due": None, "too_big": False})
        self.assert_ok(self.preview())
        self.ready("P16")
        self.assert_refused(self.preview(), "Para sortear a 21 personas primero realiza el pago")
