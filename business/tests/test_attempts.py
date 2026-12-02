"""An organizer's account stands for any secret holder: the same limit guards passwords and PINs."""
from datetime import timedelta
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase, override_settings
from django.utils import timezone
from business.attempts import WRONG, attempt, wait_minutes

SECRET = "Nieve!Feliz2026"


class WaitTests(SimpleTestCase):
    def test_every_fifth_failure_waits_longer_up_to_an_hour(self):
        waits = {failures: wait_minutes(failures) for failures in range(1, 26)}
        self.assertEqual({failures: wait for failures, wait in waits.items() if wait}, {5: 15, 10: 30, 15: 60, 20: 60, 25: 60})


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class AttemptTests(TestCase):
    def setUp(self):
        self.holder = get_user_model().objects.create_user("duena@example.com", SECRET)

    def miss(self, times):
        return [attempt(self.holder, "otra cosa") for _ in range(times)]

    def later(self, **time):
        return patch("business.attempts.timezone.now", return_value=timezone.now() + timedelta(**time))

    def test_the_right_secret_has_no_problem_and_a_wrong_one_does(self):
        self.assertIsNone(attempt(self.holder, SECRET))
        self.assertEqual(attempt(self.holder, "otra cosa"), WRONG)

    def test_nobody_looks_the_same_as_a_wrong_secret_and_takes_the_same_work(self):
        with patch("business.attempts.make_password") as work:
            self.assertEqual(attempt(None, SECRET), WRONG)
        work.assert_called_once_with(SECRET)

    def test_after_five_failures_even_the_right_secret_waits(self):
        self.assertEqual(self.miss(5), [WRONG] * 4 + ["Demasiados intentos. Inténtalo de nuevo en 15 minutos."])
        with self.later(minutes=14, seconds=1):
            self.assertEqual(attempt(self.holder, SECRET), "Demasiados intentos. Inténtalo de nuevo en 1 minuto.")
        with self.later(minutes=15, seconds=1):
            self.assertIsNone(attempt(self.holder, SECRET))

    def test_the_wait_ends_at_its_exact_moment(self):
        self.miss(5)
        with patch("business.attempts.timezone.now", return_value=self.holder.locked_until):
            self.assertIsNone(attempt(self.holder, SECRET))

    def test_trying_while_waiting_does_not_make_the_wait_longer(self):
        self.miss(5)
        until = self.holder.locked_until
        self.miss(5)
        self.holder.refresh_from_db()
        self.assertEqual((self.holder.failed_attempts, self.holder.locked_until), (5, until))

    def test_a_success_forgets_earlier_failures(self):
        self.miss(4)
        attempt(self.holder, SECRET)
        self.assertEqual(self.miss(4), [WRONG] * 4)
        self.assertIsNone(attempt(self.holder, SECRET))

    def test_failures_after_the_wait_keep_counting(self):
        self.miss(5)
        with self.later(minutes=16):
            self.assertEqual(self.miss(5)[-1], "Demasiados intentos. Inténtalo de nuevo en 30 minutos.")

    def test_the_count_is_saved(self):
        self.miss(5)
        self.holder.refresh_from_db()
        self.assertEqual(self.holder.failed_attempts, 5)
        self.assertGreater(self.holder.locked_until, timezone.now())
