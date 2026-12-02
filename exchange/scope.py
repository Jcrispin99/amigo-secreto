from contextlib import contextmanager
from django.db import connection, transaction

SETTING = "app.event_id"


def _current():
    with connection.cursor() as cursor:
        cursor.execute("SELECT current_setting(%s, true)", [SETTING])
        return cursor.fetchone()[0] or ""


def _use(value):
    with connection.cursor() as cursor:
        cursor.execute("SELECT set_config(%s, %s, true)", [SETTING, value])


@contextmanager
def event_scope(event):
    """Open one event's data. Outside this block the database shows and accepts nothing.

    The setting lives only in this transaction, so it cannot leak into another request."""
    wanted = str(event.pk)
    with transaction.atomic():
        previous = _current()
        if previous not in ("", wanted):
            raise RuntimeError("Ya hay otro evento abierto.")
        _use(wanted)
        yield
        _use(previous)
