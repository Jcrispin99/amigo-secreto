from django.contrib.auth import get_user_model
from django.test import Client
from business.models import Event, Membership, Organization
from business.tests.api import PASSWORD
from exchange.tests.api import NEW_PIN, EventCase


class OrganizerCase(EventCase):
    def setUp(self):
        super().setUp()
        self.ana = self.joined()

    def state(self, client=None):
        return self.get("organizer/state", client or self.organizer)

    def reset(self, participant=None, client=None):
        return self.post("organizer/reset-pin", {"id": (participant or self.ana).pk}, client or self.organizer)

    def temporary_pin(self):
        response = self.reset()
        self.assertEqual(response.status_code, 200, response.content.decode())
        return response.json()["pin"]


class StateTests(OrganizerCase):
    def test_the_organizer_sees_the_event_its_link_and_who_joined(self):
        luis = self.joined(Client(), code="EMP-002", first_name="Luis")
        state = self.state().json()
        self.assertEqual(state["event"], {"name": self.event.name, "business": "Panadería Sol", "date": None, "budget": "50.00",
                                          "currency": "PEN", "registration": "open", "theme": "paper", "reveal": "surprise", "welcome": ""})
        self.assertEqual(state["invite"], self.event.invite_code)
        self.assertEqual([(p["id"], p["name"], p["code"], p["approved"]) for p in state["roster"]],
                         [(self.ana.pk, "Ana Soto", "EMP-001", False), (luis.pk, "Luis Soto", "EMP-002", False)])

    def test_each_organizer_sees_only_their_own_event(self):
        other = Client()
        self.business(other, email="otra@example.com")
        self.assertEqual(self.state(other).json()["roster"], [])

    def test_an_event_id_sent_by_the_browser_is_ignored(self):
        other = Client()
        self.business(other, email="otra@example.com")
        response = self.get("organizer/state", other, event_id=self.event.pk, invite=self.event.invite_code)
        self.assertEqual(response.json()["roster"], [])

    def test_the_newest_event_of_the_business_is_the_current_one(self):
        Event.objects.create(organization=self.event.organization, name="Navidad 2031")
        self.assertEqual(self.state().json()["event"]["name"], "Navidad 2031")

    def test_participants_and_visitors_cannot_see_it(self):
        self.assert_refused(self.state(self.client), "Ingresa", 401)
        self.assert_refused(self.state(Client()), "Ingresa", 401)

    def test_an_account_without_a_business_is_refused_even_the_platform_owner(self):
        Organization.objects.create(name="Sin nadie")
        owner = Client()
        owner.force_login(get_user_model().objects.create_superuser("yo@example.com", PASSWORD))
        self.assert_refused(self.state(owner), "no organiza ningún evento", 403)

    def test_an_organizer_removed_from_the_business_is_out_at_once(self):
        Membership.objects.all().delete()
        self.assert_refused(self.state(), "no organiza ningún evento", 403)


class ResetPinTests(OrganizerCase):
    def test_the_old_pin_stops_working_and_the_temporary_one_works(self):
        temporary = self.temporary_pin()
        self.assertRegex(temporary, r"\A[0-9]{6}\Z")
        self.assert_refused(self.enter(Client()), "no coinciden")
        self.assertEqual(self.enter(Client(), pin=temporary).status_code, 200)

    def test_sessions_opened_with_the_old_pin_end(self):
        self.temporary_pin()
        self.assert_refused(self.me(), "Ingresa", 401)

    def test_whoever_enters_with_a_temporary_pin_must_choose_their_own(self):
        temporary = self.temporary_pin()
        self.enter(pin=temporary)
        self.assertTrue(self.me().json()["me"]["must_change_pin"])
        self.assertEqual(self.post("participant/change-pin", {"current_pin": temporary, "pin": NEW_PIN}).status_code, 200)
        self.assertFalse(self.me().json()["me"]["must_change_pin"])
        self.assertEqual(self.enter(Client(), pin=NEW_PIN).status_code, 200)

    def test_it_frees_someone_who_was_waiting(self):
        for _ in range(5):
            self.enter(Client(), pin=NEW_PIN)
        self.assertEqual(self.enter(Client(), pin=self.temporary_pin()).status_code, 200)

    def test_an_organizer_cannot_reset_someone_of_another_business(self):
        other = Client()
        self.business(other, email="otra@example.com")
        self.assert_refused(self.reset(client=other), "No se encontró", 404)
        self.assertEqual(self.enter(Client()).status_code, 200)

    def test_only_an_organizer_can_reset(self):
        self.assert_refused(self.reset(client=self.client), "Ingresa", 401)
        self.assert_refused(self.reset(client=Client()), "Ingresa", 401)

    def test_someone_who_does_not_exist_is_not_found(self):
        for value in (0, "x", "", None):
            with self.subTest(value):
                self.assert_refused(self.post("organizer/reset-pin", {"id": value}, self.organizer), "Participante: ")
        self.assert_refused(self.post("organizer/reset-pin", {"id": 10 ** 30}, self.organizer), "No se encontró", 404)
