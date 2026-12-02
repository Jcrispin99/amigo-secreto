"""Rules of the 6-digit PIN a participant enters with."""
from secrets import randbelow

DIGITS = 6
IN_A_ROW = "0123456789"


def is_easy(pin, document):
    """The first ones someone would try: repeated blocks, digits in a row, a piece of the document."""
    repeated = any(pin == pin[:size] * (DIGITS // size) for size in (1, 2, 3))
    return repeated or any(pin in digits for digits in (IN_A_ROW, IN_A_ROW[::-1], document))


def random_pin(document):
    while True:
        pin = f"{randbelow(10 ** DIGITS):0{DIGITS}}"
        if not is_easy(pin, document):
            return pin
