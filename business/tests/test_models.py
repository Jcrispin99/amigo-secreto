from django.contrib.auth import authenticate, get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase
from business.models import Event, Membership, Organization

User = get_user_model()


class BusinessTests(TestCase):
    def setUp(self):
        self.organization = Organization.objects.create(name="Panadería", slug="panaderia")

    def test_organizers_sign_in_with_their_email_in_any_case(self):
        user = User.objects.create_user("Duena@Example.com", "Nieve!Feliz2026")
        self.assertEqual(authenticate(username="duena@example.com", password="Nieve!Feliz2026"), user)
        self.assertFalse(user.is_staff)
        with self.assertRaises(IntegrityError), transaction.atomic():
            User.objects.create_user("DUENA@example.com", "Nieve!Feliz2026")

    def test_only_the_platform_owner_is_staff(self):
        owner = User.objects.create_superuser("yo@example.com", "Nieve!Feliz2026")
        self.assertTrue(owner.is_staff and owner.is_superuser)

    def test_a_person_may_organize_several_businesses_but_joins_each_once(self):
        user = User.objects.create_user("duena@example.com", "Nieve!Feliz2026")
        gym = Organization.objects.create(name="Gimnasio", slug="gimnasio")
        Membership.objects.create(user=user, organization=self.organization)
        Membership.objects.create(user=user, organization=gym)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Membership.objects.create(user=user, organization=gym)

    def test_each_event_gets_its_own_unguessable_invitation(self):
        codes = {Event.objects.create(organization=self.organization, name=f"Evento {n}").invite_code for n in range(20)}
        self.assertEqual(len(codes), 20)
        self.assertTrue(all(len(code) >= 16 for code in codes))
