from django.test import Client
from business.tests.api import ApiCase
from exchange.models import Participant
from exchange.scope import event_scope

PIN = "482913"
ANA = {"dni": "90000001", "first_name": "Ana", "last_name": "Soto", "pin": PIN}


class EventCase(ApiCase):
    """One business with its organizer's browser; self.client is the browser of a participant."""

    def setUp(self):
        self.organizer = Client()
        self.event = self.business(self.organizer)

    def register(self, client=None, event=None, **changes):
        return self.post("participant/register", ANA | {"invite": (event or self.event).invite_code} | changes, client)

    def joined(self, client=None, event=None, **changes):
        """Register a participant in a browser and return the stored row."""
        event = event or self.event
        response = self.register(client, event, **changes)
        self.assertEqual(response.status_code, 201, response.content.decode())
        return self.stored(changes.get("dni", ANA["dni"]), event)

    def stored(self, document=ANA["dni"], event=None):
        with event_scope(event or self.event):
            return Participant.objects.filter(document=document).first()

    def enter(self, client=None, event=None, **changes):
        data = {"invite": (event or self.event).invite_code, "dni": ANA["dni"], "pin": PIN}
        return self.post("participant/login", data | changes, client)

    def me(self, client=None):
        return self.get("participant/state", client)
