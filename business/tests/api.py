import json
from unittest.mock import patch
from django.test import TestCase, override_settings
from business.models import Event
from business.payments import Plan

PASSWORD = "Nieve!Feliz2026"
THREE_PLANS = patch("business.payments.PLANS", [Plan(5, 0), Plan(30, 49), Plan(100, 99)])
BUSINESS = {"business": "Panadería Sol", "email": "duena@example.com", "password": PASSWORD}


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class ApiCase(TestCase):
    """Request helpers. Each client is one browser."""

    def post(self, path, data=None, client=None):
        return (client or self.client).post(f"/api/{path}", json.dumps(data or {}), content_type="application/json")

    def get(self, path, client=None, **query):
        return (client or self.client).get(f"/api/{path}", query)

    def assert_refused(self, response, text="", status=400):
        self.assertEqual(response.status_code, status, response.content.decode())
        self.assertIn(text, response.json()["error"])

    def business(self, client=None, **changes):
        """Register a business in a browser and return its event."""
        response = self.post("organizer/register", BUSINESS | changes, client)
        self.assertEqual(response.status_code, 201, response.content.decode())
        return Event.objects.latest("pk")
