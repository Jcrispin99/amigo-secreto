from unittest.mock import patch
from django.test import SimpleTestCase
from exchange.pins import is_easy, random_pin

CODE = "90123857"


class PinTests(SimpleTestCase):
    def test_repeated_digits_or_blocks_are_easy(self):
        for pin in ("000000", "777777", "121212", "838383", "147147"):
            self.assertTrue(is_easy(pin, CODE), pin)

    def test_digits_in_a_row_are_easy_both_ways(self):
        for pin in ("123456", "012345", "456789", "654321", "987654"):
            self.assertTrue(is_easy(pin, CODE), pin)

    def test_a_piece_of_the_code_is_easy(self):
        for pin in ("901238", "012385", "123857"):
            self.assertTrue(is_easy(pin, CODE), pin)

    def test_other_pins_are_fine(self):
        for pin in ("482913", "135791", "112233", "123457", "234569", "758321", "147148"):
            self.assertFalse(is_easy(pin, CODE), pin)

    def test_random_pins_have_six_digits_and_skip_easy_ones(self):
        with patch("exchange.pins.randbelow", side_effect=[123456, 901238, 482]) as draw:
            self.assertEqual(random_pin(CODE), "000482")
        draw.assert_called_with(1_000_000)
