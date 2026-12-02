from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.db import IntegrityError
from django.test import Client
from business.models import Event, Membership, Organization
from business.tests.api import BUSINESS, PASSWORD, ApiCase

User = get_user_model()


class RegisterTests(ApiCase):
    def test_a_business_starts_with_its_organizer_and_an_open_event(self):
        with patch("django.utils.timezone.localdate") as today:
            today.return_value.year = 2031
            event = self.business(business="  Panadería   Sol ")
        self.assertEqual((event.name, event.registration, event.organization.name), ("Amigo secreto 2031", "open", "Panadería Sol"))
        user = event.organization.members.get()
        self.assertEqual((user.email, user.is_staff, user.is_superuser), ("duena@example.com", False, False))
        self.assertEqual(self.client.session["_auth_user_id"], str(user.pk))

    def test_the_email_is_used_once_in_any_case(self):
        self.business()
        self.assert_refused(self.post("organizer/register", BUSINESS | {"email": "DUENA@example.com"}), "Este correo ya tiene una cuenta")
        self.assertEqual(Organization.objects.count(), 1)

    def test_incomplete_or_weak_data_leaves_nothing_behind(self):
        cases = {"business": ("", "Negocio"), "email": ("no es correo", "Correo"), "password": ("12345678", "Contraseña")}
        for field, (value, label) in cases.items():
            with self.subTest(field):
                self.assert_refused(self.post("organizer/register", BUSINESS | {field: value}), f"{label}: ")
        self.assertFalse(User.objects.exists() or Organization.objects.exists() or Event.objects.exists())

    def test_a_password_like_the_email_is_refused(self):
        self.assert_refused(self.post("organizer/register", BUSINESS | {"password": "duena@example.com"}), "Contraseña: ")

    def test_a_failure_halfway_leaves_nothing_behind(self):
        with patch.object(Event.objects, "create", side_effect=IntegrityError):
            self.assert_refused(self.post("organizer/register", BUSINESS), "ya existe", 409)
        self.assertFalse(User.objects.exists() or Organization.objects.exists() or Membership.objects.exists())

    def test_two_businesses_may_share_their_name(self):
        self.business()
        self.business(Client(), email="otra@example.com")
        self.assertEqual(Organization.objects.filter(name="Panadería Sol").count(), 2)


class LoginTests(ApiCase):
    def setUp(self):
        self.business(Client())

    def login(self, client=None, **changes):
        return self.post("organizer/login", {"email": BUSINESS["email"], "password": PASSWORD} | changes, client)

    def signed_in(self):
        return "_auth_user_id" in self.client.session

    def test_login_and_logout(self):
        self.assertEqual(self.login(email=" DUENA@example.com ").status_code, 200)
        self.assertTrue(self.signed_in())
        self.assertEqual(self.post("organizer/logout").status_code, 200)
        self.assertFalse(self.signed_in())

    def test_a_wrong_password_and_an_unknown_email_look_the_same(self):
        wrong, unknown = self.login(password="otra"), self.login(email="nadie@example.com")
        self.assert_refused(wrong, "no coinciden")
        self.assertEqual(wrong.json(), unknown.json())
        self.assertFalse(self.signed_in())

    def test_disabled_accounts_cannot_enter(self):
        User.objects.update(is_active=False)
        self.assert_refused(self.login(), "no coinciden")

    def test_attempts_are_limited_across_browsers(self):
        for _ in range(4):
            self.login(Client(), password="otra")
        self.assert_refused(self.login(Client(), password="otra"), "Demasiados intentos")
        self.assert_refused(self.login(), "Demasiados intentos")
        self.assertFalse(self.signed_in())
