"""Real simultaneous connections: guesses sent together must be counted one by one."""
from concurrent.futures import ThreadPoolExecutor
from django.core.exceptions import ValidationError
from django.db import connection
from django.test import Client, TransactionTestCase, override_settings
from business.models import Event, User
from business.services import register_business, sign_in as organizer_sign_in
from exchange.access import locked
from exchange.models import DraftPair, Gift, Participant
from exchange.scope import event_scope
from exchange.services import register_participant, sign_in

GUESSES = 12


def parallel(guess):
    def one(_):
        try:
            guess()
        except ValidationError as error:
            return error.messages[0]
        finally:
            connection.close()
    with ThreadPoolExecutor(GUESSES) as pool:
        return list(pool.map(one, range(GUESSES)))


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class ParallelGuessTests(TransactionTestCase):
    def setUp(self):
        self.organizer = register_business("Panadería Sol", "duena@example.com", "Nieve!Feliz2026")
        self.event = self.organizer.organizations.get().events.get()

    def assert_only_five_were_checked(self, answers, holder):
        self.assertEqual(sum(answer.startswith("Los datos no coinciden") for answer in answers), 4)
        self.assertEqual(holder.failed_attempts, 5)

    def test_participant_pins(self):
        register_participant(self.event, "EMP-001", "Ana", "Soto", "482913")
        answers = parallel(lambda: sign_in(self.event, "EMP-001", "739158"))
        with event_scope(self.event):
            self.assert_only_five_were_checked(answers, Participant.objects.get())

    def test_organizer_passwords(self):
        answers = parallel(lambda: organizer_sign_in("duena@example.com", "otra cosa"))
        self.assert_only_five_were_checked(answers, User.objects.get())


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class OneChangeAtATimeTests(TransactionTestCase):
    def setUp(self):
        self.organizer = register_business("Panadería Sol", "duena@example.com", "Nieve!Feliz2026")
        self.event = self.organizer.organizations.get().events.get()

    def ready(self, code):
        register_participant(self.event, code, "Persona", code, "482913")
        with event_scope(self.event):
            person = Participant.objects.get(code=code)
            Participant.objects.filter(pk=person.pk).update(approved=True)
            Gift.objects.bulk_create([Gift(event=self.event, participant=person, slot=slot, title="Taza") for slot in (1, 2, 3)])

    def test_impatient_clicks_on_preview_all_work_and_leave_one_draft(self):
        for code in ("A", "B", "C", "D", "E"):
            self.ready(code)
        browsers = [Client() for _ in range(GUESSES)]
        for browser in browsers:
            browser.force_login(self.organizer)

        def click(browser):
            try:
                return browser.post("/api/organizer/draw-preview", "{}", content_type="application/json").status_code
            finally:
                connection.close()
        with ThreadPoolExecutor(GUESSES) as pool:
            answers = list(pool.map(click, browsers))
        self.assertEqual(set(answers), {200})
        with event_scope(self.event):
            self.assertEqual(DraftPair.objects.count(), 5)

    def test_people_keep_joining_while_the_organizer_changes_something(self):
        def join():
            try:
                with connection.cursor() as cursor:
                    cursor.execute("SET lock_timeout = '2s'")
                return register_participant(Event.objects.get(), "A", "Ana", "Soto", "482913")
            finally:
                connection.close()
        with ThreadPoolExecutor(1) as pool, event_scope(self.event):
            locked(self.event, "POST")
            self.assertEqual(pool.submit(join).result().code, "A")
