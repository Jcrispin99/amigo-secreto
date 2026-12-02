"""One limit for every secret someone can guess: organizer passwords and participant PINs."""
from datetime import timedelta
from math import ceil
from django.contrib.auth.hashers import check_password, make_password
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _, ngettext

TRIES = 5
WAITS = [15, 30, 60]
WRONG = _("Los datos no coinciden. Revísalos e inténtalo de nuevo.")


class LimitedAttempts(models.Model):
    """Someone with a hashed secret, kept in SECRET_FIELD."""
    SECRET_FIELD = "password"
    failed_attempts = models.PositiveIntegerField(default=0, editable=False)
    locked_until = models.DateTimeField(null=True, blank=True, editable=False)

    class Meta:
        abstract = True

    def reset_attempts(self):
        self.failed_attempts, self.locked_until = 0, None


def wait_minutes(failures):
    """Minutes to wait after this many failures in a row; 0 unless a group of TRIES was just completed."""
    if failures % TRIES:
        return 0
    return WAITS[min(failures // TRIES, len(WAITS)) - 1]


def attempt(holder, secret):
    """Check a secret and count the attempt. Returns the problem to show, or None when it is right.

    The caller reads the holder with select_for_update, so parallel guesses are counted one by one.
    It never raises: the caller's transaction has to finish well for the count to be kept."""
    if holder is None:
        make_password(secret)
        return WRONG
    now = timezone.now()
    if holder.locked_until and holder.locked_until > now:
        return too_many(holder.locked_until - now)
    if check_password(secret, getattr(holder, holder.SECRET_FIELD)):
        holder.reset_attempts()
        problem = None
    else:
        problem = count_failure(holder, now)
    holder.save(update_fields=["failed_attempts", "locked_until"])
    return problem


def count_failure(holder, now):
    holder.failed_attempts += 1
    wait = timedelta(minutes=wait_minutes(holder.failed_attempts))
    if not wait:
        return WRONG
    holder.locked_until = now + wait
    return too_many(wait)


def too_many(wait):
    minutes = ceil(wait / timedelta(minutes=1))
    return ngettext("Demasiados intentos. Inténtalo de nuevo en {minutes} minuto.",
                    "Demasiados intentos. Inténtalo de nuevo en {minutes} minutos.", minutes).format(minutes=minutes)
