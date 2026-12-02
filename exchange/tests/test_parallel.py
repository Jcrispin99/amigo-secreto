"""Real simultaneous connections: guesses sent together must be counted one by one."""
from concurrent.futures import ThreadPoolExecutor
from django.core.exceptions import ValidationError
from django.db import connection
from django.test import TransactionTestCase, override_settings
from business.models import User
from business.services import register_business, sign_in as organizer_sign_in
from exchange.models import Participant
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
        register_participant(self.event, "90000001", "Ana", "Soto", "482913")
        answers = parallel(lambda: sign_in(self.event, "90000001", "739158"))
        with event_scope(self.event):
            self.assert_only_five_were_checked(answers, Participant.objects.get())

    def test_organizer_passwords(self):
        answers = parallel(lambda: organizer_sign_in("duena@example.com", "otra cosa"))
        self.assert_only_five_were_checked(answers, User.objects.get())
