from io import StringIO
from django.core.management import CommandError, call_command
from django.test import Client
from exchange.models import Gift, Participant
from exchange.scope import event_scope
from exchange.tests.api import EventCase


class SeedDemoTests(EventCase):
    def seed(self, *args):
        output = StringIO()
        with self.settings(DEBUG=True):
            call_command("seed_demo", *args, stdout=output)
        return output.getvalue()

    def people(self, event=None):
        with event_scope(event or self.event):
            return Participant.objects.count(), Gift.objects.count()

    def test_it_adds_people_ready_for_the_draw_who_can_enter(self):
        output = self.seed("duena@example.com")
        self.assertIn("DEMO-1", output)
        self.assertEqual(self.people(), (8, 24))
        roster = self.get("organizer/state", self.organizer).json()
        self.assertEqual(roster["billing"]["people"], 8)
        self.assert_ok(self.enter(code="demo-1", pin="482913"))

    def test_it_can_add_a_team_too_big_for_the_free_plan(self):
        output = self.seed("duena@example.com", "25")
        self.assertIn("DEMO-25 · Ana Demo 4", output)
        self.assertEqual(self.people(), (25, 75))
        self.assertIsNotNone(self.get("organizer/state", self.organizer).json()["billing"]["due"])

    def test_it_can_be_repeated(self):
        self.seed("duena@example.com")
        self.seed("duena@example.com")
        self.assertEqual(self.people(), (8, 24))

    def test_it_only_touches_the_event_of_that_organizer(self):
        other = self.business(Client(), email="otra@example.com")
        self.seed("DUENA@example.com")
        self.assertEqual(self.people(other), (0, 0))

    def test_it_needs_an_organizer_with_an_event(self):
        with self.assertRaisesMessage(CommandError, "No hay un negocio con ese correo"):
            self.seed("nadie@example.com")

    def test_it_never_runs_on_the_real_site(self):
        with self.assertRaisesMessage(CommandError, "solo funciona en pruebas"):
            call_command("seed_demo", "duena@example.com")
        self.assertEqual(self.people(), (0, 0))
