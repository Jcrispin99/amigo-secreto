import json
from django.test import Client
from business.tests.api import ApiCase
from exchange.models import Participant
from exchange.scope import event_scope

PIN = "482913"
NEW_PIN = "739158"
ANA = {"code": "EMP-001", "first_name": "Ana", "last_name": "Soto", "pin": PIN}

GIFT = {"title": "Una taza", "description": "Azul", "url": "https://example.com/taza", "price": "45.90"}
BLANK = {"title": "", "description": "", "url": "", "price": ""}
GIFTS = [GIFT, GIFT, GIFT]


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
        return self.stored(changes.get("code", ANA["code"]), event)

    def stored(self, code=ANA["code"], event=None):
        with event_scope(event or self.event):
            return Participant.objects.filter(code=code.upper()).first()

    def enter(self, client=None, event=None, **changes):
        data = {"invite": (event or self.event).invite_code, "code": ANA["code"], "pin": PIN}
        return self.post("participant/login", data | changes, client)

    def me(self, client=None):
        return self.get("participant/state", client)

    def organize(self, path, data=None):
        return self.post(f"organizer/{path}", data, self.organizer)

    def assert_ok(self, response):
        self.assertEqual(response.status_code, 200, response.content.decode())
        return response.json()

    def save_gifts(self, client=None, gifts=GIFTS, **files):
        body = {"payload": json.dumps({"gifts": gifts}), **files}
        with self.captureOnCommitCallbacks(execute=True):
            return (client or self.client).post("/api/participant/gifts", body)

    def ready(self, code, gifts=GIFTS, approved=True, name=None):
        """A participant in their own browser, with gifts and approval. Returns (row, browser)."""
        browser = Client()
        person = self.joined(browser, code=code, first_name=name or code.title())
        self.assert_ok(self.save_gifts(browser, gifts))
        if approved:
            self.assert_ok(self.organize("approve", {"id": person.pk, "approved": True}))
        return person, browser
