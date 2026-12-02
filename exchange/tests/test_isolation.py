"""Each test plays a programmer who forgot a filter. The database must still keep businesses apart."""
from django.apps import apps
from django.db import DatabaseError, IntegrityError, connection, transaction
from django.test import TestCase
from business.models import Event, Organization
from exchange.models import Assignment, Category, DraftPair, DrawRule, Gift, Nomination, Participant
from exchange.scope import event_scope


def rows(sql, *params):
    with connection.cursor() as cursor:
        cursor.execute(sql, params)
        return cursor.fetchall()


class IsolationTests(TestCase):
    def setUp(self):
        self.bakery = self.event("Panadería")
        self.gym = self.event("Gimnasio")
        with event_scope(self.bakery):
            self.ana = self.person(self.bakery, "11111111")
            self.gift = Gift.objects.create(event=self.bakery, participant=self.ana, slot=1, title="Taza")
        with event_scope(self.gym):
            self.luis = self.person(self.gym, "22222222")
            self.sara = self.person(self.gym, "33333333")

    def event(self, name):
        organization = Organization.objects.create(name=name, slug=name.lower())
        return Event.objects.create(organization=organization, name="Navidad 2026")

    def person(self, event, document):
        return Participant.objects.create(event=event, document=document, first_name="Persona", last_name=document)

    def test_without_choosing_an_event_nothing_can_be_read_or_written(self):
        self.assertEqual(Participant.objects.count(), 0)
        self.assertEqual(Gift.objects.count(), 0)
        with self.assertRaises(DatabaseError), transaction.atomic():
            self.person(self.bakery, "44444444")

    def test_an_unfiltered_query_only_returns_the_current_event(self):
        with event_scope(self.bakery):
            self.assertEqual(list(Participant.objects.all()), [self.ana])
        with event_scope(self.gym):
            self.assertEqual(set(Participant.objects.all()), {self.luis, self.sara})

    def test_knowing_an_id_does_not_give_access_to_another_event(self):
        with event_scope(self.gym):
            self.assertFalse(Participant.objects.filter(pk=self.ana.pk).exists())
            self.assertEqual(Participant.objects.filter(pk=self.ana.pk).update(first_name="Robado"), 0)
            self.assertEqual(Gift.objects.filter(pk=self.gift.pk).delete()[0], 0)
        with event_scope(self.bakery):
            self.ana.refresh_from_db()
            self.assertEqual(self.ana.first_name, "Persona")
            self.assertTrue(Gift.objects.filter(pk=self.gift.pk).exists())

    def test_rows_cannot_be_written_into_or_moved_to_another_event(self):
        with event_scope(self.gym):
            with self.assertRaises(DatabaseError), transaction.atomic():
                self.person(self.bakery, "44444444")
            with self.assertRaises(DatabaseError), transaction.atomic():
                Participant.objects.filter(pk=self.luis.pk).update(event=self.bakery)

    def test_a_row_cannot_point_to_a_person_of_another_event(self):
        builders = {
            "gift": lambda: Gift(event=self.gym, participant=self.ana, slot=1, title="x"),
            "assignment": lambda: Assignment(event=self.gym, giver=self.luis, receiver=self.ana),
            "rule": lambda: DrawRule(event=self.gym, kind="avoid", giver=self.ana, receiver=self.luis),
            "draft": lambda: DraftPair(event=self.gym, giver=self.luis, receiver=self.ana),
        }
        for label, build in builders.items():
            with self.subTest(label), event_scope(self.gym), self.assertRaises(IntegrityError), transaction.atomic():
                build().save()
                connection.check_constraints()

    def test_a_nomination_cannot_mix_people_or_categories_of_two_events(self):
        with event_scope(self.bakery):
            other = Category.objects.create(event=self.bakery, title="Más alegre")
        with event_scope(self.gym):
            own = Category.objects.create(event=self.gym, title="Más alegre")
            for category, nominee in ((other, self.sara), (own, self.ana)):
                with self.subTest(category=category.pk), self.assertRaises(IntegrityError), transaction.atomic():
                    Nomination.objects.create(event=self.gym, category=category, nominator=self.luis, nominee=nominee)
                    connection.check_constraints()

    def test_the_same_document_may_join_two_events_but_only_once_each(self):
        with event_scope(self.gym):
            self.person(self.gym, self.ana.document)
            with self.assertRaises(IntegrityError), transaction.atomic():
                self.person(self.gym, self.ana.document)

    def test_the_scope_ends_with_its_block_even_after_an_error(self):
        with event_scope(self.bakery):
            self.assertEqual(Participant.objects.count(), 1)
        self.assertEqual(Participant.objects.count(), 0)
        with self.assertRaises(ValueError), event_scope(self.bakery):
            raise ValueError
        self.assertEqual(Participant.objects.count(), 0)

    def test_two_events_can_never_be_open_at_once(self):
        with event_scope(self.bakery):
            with self.assertRaises(RuntimeError), event_scope(self.gym):
                self.fail("nested scope")
            with event_scope(self.bakery):
                self.assertEqual(Participant.objects.count(), 1)
            self.assertEqual(Participant.objects.count(), 1)


class StructureTests(TestCase):
    """Fail as soon as someone adds a table without protection."""

    def test_the_application_role_cannot_bypass_the_separation(self):
        self.assertEqual(rows("SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user"), [(False, False)])

    def test_every_exchange_table_is_locked_to_its_event(self):
        for model in apps.get_app_config("exchange").get_models():
            with self.subTest(model.__name__):
                self.assertFalse(model._meta.get_field("event").null)
                table = model._meta.db_table
                self.assertEqual(rows("SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname = %s", table), [(True, True)])
                self.assertEqual(rows("SELECT policyname, cmd FROM pg_policies WHERE tablename = %s", table), [("event_isolation", "ALL")])

    def test_every_link_between_exchange_tables_also_matches_the_event(self):
        for model in apps.get_app_config("exchange").get_models():
            for field in model._meta.fields:
                if field.is_relation and field.related_model._meta.app_label == "exchange":
                    with self.subTest(f"{model.__name__}.{field.name}"):
                        found = rows("""SELECT count(*) FROM pg_constraint c
                            JOIN pg_attribute e ON e.attrelid = c.conrelid AND e.attnum = c.conkey[1]
                            JOIN pg_attribute f ON f.attrelid = c.conrelid AND f.attnum = c.conkey[2]
                            WHERE c.contype = 'f' AND c.conrelid = %s::regclass AND cardinality(c.conkey) = 2
                            AND e.attname = 'event_id' AND f.attname = %s""", model._meta.db_table, field.column)
                        self.assertEqual(found, [(1,)])
