"""What the organizer does with the event and with the people who join."""
from django.test import Client
from exchange.models import Gift
from exchange.scope import event_scope
from exchange.tests.api import NEW_PIN, EventCase


class RosterTests(EventCase):
    def setUp(self):
        super().setUp()
        self.ana = self.joined()

    def approve(self, approved=True, person=None):
        return self.organize("approve", {"id": (person or self.ana).pk, "approved": approved})

    def reject(self):
        with self.captureOnCommitCallbacks(execute=True):
            return self.organize("reject", {"id": self.ana.pk})

    def roster(self):
        return self.get("organizer/state", self.organizer).json()["roster"]

    def test_approval_is_given_and_withdrawn(self):
        self.assert_ok(self.approve())
        self.assertTrue(self.stored().approved)
        self.assert_ok(self.approve())
        self.assertTrue(self.stored().approved)
        self.assert_ok(self.approve(False))
        self.assertFalse(self.stored().approved)

    def test_a_pending_person_can_be_rejected_and_their_code_is_free_again(self):
        self.assert_ok(self.save_gifts())
        self.assert_ok(self.reject())
        self.assertIsNone(self.stored())
        with event_scope(self.event):
            self.assertFalse(Gift.objects.exists())
        self.joined(Client(), first_name="Otra")

    def test_an_approved_person_is_not_rejected(self):
        self.approve()
        self.assert_refused(self.reject(), "Primero retira la aprobación")
        self.assertIsNotNone(self.stored())

    def test_the_roster_says_how_far_each_person_is(self):
        self.save_gifts(gifts=[{"title": "Taza"}, {}, {}])
        self.assertEqual(self.roster(), [{"id": self.ana.pk, "name": "Ana Soto", "code": "EMP-001", "approved": False,
                                          "gift_count": 1, "drawn": False}])

    def test_another_business_changes_nothing_here(self):
        mine, self.organizer = self.organizer, Client()
        self.business(self.organizer, email="otra@example.com")
        self.assert_refused(self.approve(), "No se encontró", 404)
        self.assert_refused(self.reject(), "No se encontró", 404)
        self.organizer = mine
        self.assertFalse(self.roster()[0]["approved"])

    def test_only_the_organizer_decides(self):
        for path in ("approve", "reject", "registration", "settings", "presentation"):
            for browser in (self.client, Client()):
                with self.subTest(path):
                    self.assert_refused(self.post(f"organizer/{path}", {"id": self.ana.pk, "approved": True}, browser), "Ingresa", 401)


class SettingsTests(EventCase):
    SETTINGS = {"name": "Navidad del taller", "exchange_date": "2026-12-23", "budget": "30.50", "currency": "USD"}

    def event_data(self):
        return self.get("organizer/state", self.organizer).json()["event"]

    def test_the_organizer_changes_the_event(self):
        self.assert_ok(self.organize("settings", self.SETTINGS))
        self.assertEqual(self.event_data(), {"name": "Navidad del taller", "business": "Panadería Sol", "date": "2026-12-23",
                                             "budget": "30.50", "currency": "USD", "registration": "open", "theme": "paper", "reveal": "surprise", "welcome": ""})

    def test_the_date_may_wait(self):
        self.assert_ok(self.organize("settings", self.SETTINGS | {"exchange_date": ""}))
        self.assertIsNone(self.event_data()["date"])

    def test_wrong_settings_change_nothing(self):
        before = self.event_data()
        cases = {"name": ("", "Nombre"), "exchange_date": ("mañana", "Fecha"), "budget": ("-1", "Presupuesto"), "currency": ("XXX", "Moneda")}
        for field, (value, label) in cases.items():
            with self.subTest(field):
                self.assert_refused(self.organize("settings", self.SETTINGS | {field: value}), f"{label}: ")
        self.assertEqual(self.event_data(), before)

    def test_the_organizer_can_choose_among_known_currencies(self):
        currencies = self.get("organizer/state", self.organizer).json()["currencies"]
        self.assertEqual((currencies[:2], len(currencies)), (["PEN", "USD"], 18))

    PRESENTATION = {"theme": "mail", "reveal": "direct", "welcome": "¡Este año sí adivinan mi regalo!"}

    def test_the_organizer_chooses_how_everyone_sees_it(self):
        person, browser = self.ready("ana")
        self.assert_ok(self.organize("presentation", self.PRESENTATION))
        inside = self.me(browser).json()["event"]
        for seen in (self.event_data(), inside):
            self.assertEqual({field: seen[field] for field in self.PRESENTATION}, self.PRESENTATION)
        outside = self.get(f"invitation?invite={self.event.invite_code}").json()
        self.assertEqual((outside["theme"], outside["welcome"]), ("mail", self.PRESENTATION["welcome"]))

    def test_the_message_may_be_empty(self):
        self.assert_ok(self.organize("presentation", self.PRESENTATION | {"welcome": "  "}))
        self.assertEqual(self.event_data()["welcome"], "")

    def test_a_wrong_presentation_changes_nothing(self):
        before = self.event_data()
        for field, value, label in (("theme", "christmas", "Diseño"), ("reveal", "x", "Sorpresa"), ("welcome", "a" * 161, "Mensaje")):
            with self.subTest(field):
                self.assert_refused(self.organize("presentation", self.PRESENTATION | {field: value}), f"{label}: ")
        self.assertEqual(self.event_data(), before)

    def test_registration_is_closed_and_opened(self):
        self.assert_ok(self.organize("registration", {"open": False}))
        self.assert_refused(self.register(), "Las inscripciones ya están cerradas")
        self.assert_ok(self.organize("registration", {"open": False}))
        self.assert_ok(self.organize("registration", {"open": True}))
        self.joined()


class TemporaryPinTests(EventCase):
    def test_nothing_else_works_until_the_person_chooses_their_pin(self):
        ana = self.joined()
        temporary = self.assert_ok(self.organize("reset-pin", {"id": ana.pk}))["pin"]
        self.assert_ok(self.enter(pin=temporary))
        self.assert_refused(self.save_gifts(), "Primero elige tu clave", 403)
        self.assert_ok(self.post("participant/change-pin", {"current_pin": temporary, "pin": NEW_PIN}))
        self.assert_ok(self.save_gifts())
