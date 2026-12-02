from django.test import Client
from business.models import Event
from exchange.models import Participant
from exchange.scope import event_scope
from exchange.tests.api import NEW_PIN, PIN, EventCase


class InvitationTests(EventCase):
    def test_the_link_says_which_business_and_event_it_opens(self):
        response = self.get("invitation", invite=self.event.invite_code)
        self.assertEqual(response.json(), {"business": "Panadería Sol", "event": self.event.name, "registration": "open", "theme": "paper", "welcome": ""})

    def test_a_wrong_link_opens_nothing(self):
        for code in ("", "inventado", str(self.event.pk)):
            with self.subTest(code):
                self.assert_refused(self.get("invitation", invite=code), "enlace de invitación")
                self.assert_refused(self.register(invite=code), "enlace de invitación")
                self.assert_refused(self.enter(invite=code), "enlace de invitación")

    def test_an_event_id_sent_by_the_browser_is_ignored(self):
        other = self.business(Client(), email="otra@example.com")
        self.joined(event_id=other.pk)
        self.assertIsNone(self.stored(event=other))


class RegisterTests(EventCase):
    def test_a_new_participant_waits_for_approval_and_is_already_in(self):
        ana = self.joined(first_name="  Ana   María ")
        self.assertEqual((ana.name, ana.approved), ("Ana María Soto", False))
        self.assertEqual(self.me().json(), {
            "event": {"name": self.event.name, "business": "Panadería Sol", "date": None, "budget": "50.00", "currency": "PEN", "registration": "open",
                      "theme": "paper", "reveal": "surprise", "welcome": ""},
            "me": {"id": ana.pk, "name": "Ana María Soto", "approved": False, "must_change_pin": False},
            "invite": self.event.invite_code, "gifts": [], "recipient": None, "colleagues": [],
            "awards": {"published": False, "categories": []}})

    def test_the_pin_is_never_stored_as_written(self):
        self.assertNotIn(PIN, self.joined().pin)

    def test_the_same_code_joins_an_event_once_and_other_events_too(self):
        self.joined()
        self.assert_refused(self.register(Client(), pin=NEW_PIN), "ya está inscrito")
        self.assertEqual(self.enter(Client()).status_code, 200)
        self.joined(Client(), self.business(Client(), email="otra@example.com"))

    def test_the_code_may_be_any_worker_code_or_nickname(self):
        for number, code in enumerate(("7", "EMP-002", "juan.p", "Muñoz_3", "田中", "٤٥٦")):
            with self.subTest(code):
                browser = Client()
                self.assertEqual(self.register(browser, code=code, first_name=f"Persona {number}").status_code, 201)
                self.assertEqual(self.enter(code=code).status_code, 200)
                self.assertEqual(self.me().json()["me"]["name"], f"Persona {number} Soto")

    def test_capitals_spaces_and_letter_variants_do_not_matter_in_a_code(self):
        self.joined(code="Emp-Ñ1")
        for code in ("emp-ñ1", " EMP - Ñ1 ", "EMP-N\u03031", "ＥＭＰ-Ñ１"):
            with self.subTest(code):
                self.assertEqual(self.enter(Client(), code=code).status_code, 200)
                self.assert_refused(self.register(Client(), code=code), "Este código ya está inscrito")

    def test_wrong_data_is_refused(self):
        cases = {"code": ("", "  ", "x" * 31, "ana@soto", "<b>", "a/b", "ﬃ" * 11, "a\x00b"), "first_name": ("", " ", "x" * 81),
                 "last_name": ("", "x" * 81), "pin": ("12345", "4829130", "48291a", "482913\n", "")}
        labels = {"code": "Código", "first_name": "Nombres", "last_name": "Apellidos", "pin": "Clave"}
        for field, values in cases.items():
            for value in values:
                with self.subTest(field=field, value=value):
                    self.assert_refused(self.register(**{field: value}), f"{labels[field]}: ")
        self.assertIsNone(self.stored())

    def test_an_easy_pin_is_refused(self):
        for changes in ({"pin": "123456"}, {"code": f"EMP{PIN}"}):
            self.assert_refused(self.register(**changes), "Clave: Es fácil de adivinar")

    def test_closed_registration_refuses_new_people_but_lets_others_enter(self):
        self.joined(Client())
        Event.objects.update(registration="closed")
        self.assert_refused(self.register(code="EMP-002"), "Las inscripciones ya están cerradas")
        self.assertEqual(self.enter().status_code, 200)


class EntryTests(EventCase):
    def setUp(self):
        super().setUp()
        self.ana = self.joined(Client())

    def test_enter_and_leave(self):
        self.assert_refused(self.me(), "Ingresa", 401)
        self.assertEqual(self.enter().status_code, 200)
        self.assertEqual(self.me().json()["me"]["name"], "Ana Soto")
        self.assertEqual(self.post("participant/logout").status_code, 200)
        self.assert_refused(self.me(), "Ingresa", 401)
        self.assertEqual(self.post("participant/logout").status_code, 200)

    def test_a_wrong_pin_and_an_unknown_code_look_the_same(self):
        wrong, unknown = self.enter(pin=NEW_PIN), self.enter(code="EMP-009")
        self.assert_refused(wrong, "no coinciden")
        self.assertEqual(wrong.json(), unknown.json())
        self.assert_refused(self.me(), "Ingresa", 401)

    def test_an_incomplete_entry_is_refused(self):
        self.assert_refused(self.enter(pin=""), "Clave: ")
        self.assert_refused(self.enter(code=""), "Código: ")

    def test_attempts_are_limited_across_browsers(self):
        for _ in range(4):
            self.enter(Client(), pin=NEW_PIN)
        self.assert_refused(self.enter(Client(), pin=NEW_PIN), "Demasiados intentos")
        self.assert_refused(self.enter(), "Demasiados intentos")

    def test_the_limit_of_one_person_does_not_stop_others(self):
        self.joined(Client(), code="EMP-002")
        for _ in range(5):
            self.enter(Client(), pin=NEW_PIN)
        self.assertEqual(self.enter(code="EMP-002").status_code, 200)

    def test_the_session_is_renewed_on_entry(self):
        self.enter()
        before = self.client.session.session_key
        self.enter()
        self.assertNotEqual(self.client.session.session_key, before)

    def test_the_form_token_is_renewed_on_entry(self):
        self.get("session")
        before = self.client.cookies["csrftoken"].value
        self.enter()
        self.assertNotEqual(self.client.cookies["csrftoken"].value, before)

    def test_entering_another_event_leaves_the_first(self):
        other = self.business(Client(), email="otra@example.com")
        self.joined(Client(), other, first_name="Otra")
        self.enter()
        self.enter(event=other)
        self.assertEqual(self.me().json()["me"]["name"], "Otra Soto")

    def test_a_code_of_another_event_does_not_open_this_one(self):
        other = self.business(Client(), email="otra@example.com")
        self.assert_refused(self.enter(event=other), "no coinciden")

    def test_a_removed_participant_is_out_at_once(self):
        self.enter()
        with event_scope(self.event):
            Participant.objects.all().delete()
        self.assert_refused(self.me(), "Ingresa", 401)

    def test_organizer_and_participant_sessions_do_not_mix(self):
        self.assert_refused(self.me(self.organizer), "Ingresa", 401)
        self.joined(self.organizer, code="EMP-002")
        self.post("participant/logout", client=self.organizer)
        self.assertIn("_auth_user_id", self.organizer.session)


class ChangePinTests(EventCase):
    def setUp(self):
        super().setUp()
        self.ana = self.joined()

    def change(self, client=None, **changes):
        return self.post("participant/change-pin", {"current_pin": PIN, "pin": NEW_PIN} | changes, client)

    def test_the_new_pin_replaces_the_old_one(self):
        self.assertEqual(self.change().status_code, 200)
        self.assert_refused(self.enter(Client()), "no coinciden")
        self.assertEqual(self.enter(Client(), pin=NEW_PIN).status_code, 200)

    def test_this_browser_stays_in_and_the_others_are_out(self):
        other = Client()
        self.enter(other)
        self.change()
        self.assertEqual(self.me().status_code, 200)
        self.assert_refused(self.me(other), "Ingresa", 401)

    def test_the_current_pin_is_needed_and_its_attempts_are_limited(self):
        for _ in range(4):
            self.assert_refused(self.change(current_pin="204817"), "no coinciden")
        self.assert_refused(self.change(current_pin="204817"), "Demasiados intentos")
        self.assert_refused(self.change(), "Demasiados intentos")
        self.assertEqual(self.stored().pin, self.ana.pin)

    def test_the_new_pin_must_be_good_and_different(self):
        self.assert_refused(self.change(pin="123456"), "Clave: Es fácil de adivinar")
        browser = Client()
        self.joined(browser, code=f"EMP{NEW_PIN}")
        self.assert_refused(self.change(browser), "Clave: Es fácil de adivinar")
        self.assert_refused(self.change(pin=PIN), "Clave: Elige una distinta")
        self.assert_refused(self.change(pin="1"), "Clave: ")

    def test_only_someone_inside_can_change_it(self):
        self.assert_refused(self.change(Client()), "Ingresa", 401)
