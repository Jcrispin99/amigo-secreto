"""Old designs become the closest new one, and back."""
from importlib import import_module
from django.apps import apps
from django.test import TestCase
from business.models import THEMES, Event, Organization

migration = import_module("business.migrations.0008_presentation")


class DesignTests(TestCase):
    def test_every_old_design_becomes_a_new_one_and_back(self):
        organization = Organization.objects.create(name="Sol")
        old = ["christmas", "snow", "party", "love", "night"]
        for theme in old:
            Event.objects.create(organization=organization, name=theme, theme=theme)
        migration.forwards(apps, None)
        self.assertEqual(sorted(Event.objects.values_list("theme", flat=True)), sorted(code for code, _ in THEMES))
        migration.backwards(apps, None)
        self.assertEqual(list(Event.objects.order_by("pk").values_list("theme", flat=True)), old)
