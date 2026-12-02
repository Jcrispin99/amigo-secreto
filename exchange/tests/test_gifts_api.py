import os
import shutil
import tempfile
from pathlib import Path
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, override_settings
from exchange.models import Assignment
from exchange.scope import event_scope
from exchange.tests.api import BLANK, GIFT, GIFTS, EventCase
from exchange.tests.test_images import image_file

MEDIA = tempfile.mkdtemp(prefix="amigo-media-")


def tearDownModule():
    shutil.rmtree(MEDIA, ignore_errors=True)


class GiftTests(EventCase):
    def setUp(self):
        super().setUp()
        self.ana = self.joined()

    def gifts(self, client=None):
        return self.me(client).json()["gifts"]

    def test_gifts_keep_their_slot_and_can_be_changed(self):
        self.assert_ok(self.save_gifts(gifts=[BLANK, GIFT, BLANK]))
        self.assertEqual(self.gifts(), [{"slot": 2, "title": "Una taza", "description": "Azul", "url": "https://example.com/taza",
                                         "price": "45.90", "image": None}])
        self.assert_ok(self.save_gifts(gifts=[{"title": "Libro"}, BLANK, BLANK]))
        self.assertEqual([(gift["slot"], gift["title"], gift["price"]) for gift in self.gifts()], [(1, "Libro", None)])

    def test_three_places_are_sent_and_at_least_one_is_filled(self):
        self.assert_refused(self.save_gifts(gifts=[BLANK] * 3), "al menos un regalo")
        for wrong in (None, [], [GIFT], [GIFT] * 4, "xxx", [GIFT, GIFT, "x"], {"1": GIFT}):
            with self.subTest(wrong):
                self.assert_refused(self.save_gifts(gifts=wrong), "casilla")
        self.assertEqual(self.gifts(), [])

    def test_a_wrong_gift_is_named_and_nothing_is_saved(self):
        for field, value in (("title", ""), ("url", "javascript:alert(1)"), ("url", "ftp://example.com"), ("price", "-1"), ("price", "1.234"), ("title", "x" * 101)):
            with self.subTest(field=field, value=value):
                self.assert_refused(self.save_gifts(gifts=[GIFT, GIFT | {field: value}, BLANK]), "Opción 2: ")
        self.assertEqual(self.gifts(), [])

    def test_each_person_changes_only_their_own_list(self):
        luis = Client()
        self.joined(luis, code="EMP-002")
        self.save_gifts(luis)
        self.save_gifts(gifts=[{"title": "Libro"}, BLANK, BLANK])
        self.assertEqual(len(self.gifts(luis)), 3)

    def test_the_list_is_fixed_once_the_person_is_in_the_draw(self):
        self.save_gifts()
        luis = self.joined(Client(), code="EMP-002")
        with event_scope(self.event):
            Assignment.objects.create(event=self.event, giver=self.ana, receiver=luis)
        self.assert_refused(self.save_gifts(gifts=[GIFT, BLANK, BLANK]), "Tu lista quedó fija")
        self.assertEqual(len(self.gifts()), 3)

    def test_only_someone_inside_saves_gifts(self):
        self.assert_refused(self.save_gifts(Client()), "Ingresa", 401)


class ColleagueTests(EventCase):
    def test_only_approved_people_see_names_and_never_the_codes(self):
        luis, luis_browser = self.ready("LUIS")
        ana, ana_browser = self.ready("ANA", approved=False)
        self.assertEqual(self.me(ana_browser).json()["colleagues"], [])
        self.assertEqual(self.me(luis_browser).json()["colleagues"], [])
        self.organize("approve", {"id": ana.pk, "approved": True})
        self.assertEqual(self.me(ana_browser).json()["colleagues"], [{"id": luis.pk, "name": "Luis Soto"}])
        self.assertNotIn("LUIS\"", self.me(ana_browser).content.decode())


@override_settings(MEDIA_ROOT=MEDIA)
class GiftImageTests(EventCase):
    def setUp(self):
        shutil.rmtree(Path(MEDIA) / "gifts", ignore_errors=True)
        super().setUp()
        self.ana = self.joined()

    def image(self, slot=0, client=None):
        return self.me(client).json()["gifts"][slot]["image"]

    def files(self):
        folder = Path(MEDIA) / "gifts"
        return sorted(path.name for path in folder.iterdir()) if folder.exists() else []

    def fetch(self, url, client=None):
        return (client or self.client).get(url)

    def test_an_image_is_kept_replaced_and_removed_with_its_file(self):
        self.assert_ok(self.save_gifts(gifts=[GIFT, BLANK, BLANK], image_1=image_file()))
        first = self.image()
        self.assertEqual(len(self.files()), 1)
        self.assertIn(self.files()[0], first)
        self.assert_ok(self.save_gifts(gifts=[GIFT | {"title": "Taza azul"}, BLANK, BLANK]))
        self.assertEqual(self.image(), first)
        self.assert_ok(self.save_gifts(gifts=[GIFT, BLANK, BLANK], image_1=image_file("PNG", name="otra.png")))
        self.assertNotEqual(self.image(), first)
        self.assertEqual(len(self.files()), 1)
        self.assert_ok(self.save_gifts(gifts=[GIFT | {"remove_image": True}, BLANK, BLANK]))
        self.assertIsNone(self.image())
        self.assertEqual(self.files(), [])

    def test_the_owner_sees_the_image(self):
        self.save_gifts(gifts=[GIFT, BLANK, BLANK], image_1=image_file())
        response = self.fetch(self.image())
        self.assertEqual((response.status_code, response["Content-Type"]), (200, "image/webp"))
        self.assertIn("private", response["Cache-Control"])
        self.assertTrue(b"".join(response.streaming_content).startswith(b"RIFF"))

    def test_only_the_owner_and_their_secret_friend_see_it(self):
        self.save_gifts(gifts=[GIFT, BLANK, BLANK], image_1=image_file())
        url = self.image()
        (luis, luis_browser), (_, other) = self.ready("LUIS"), self.ready("SARA")
        for browser in (luis_browser, other, self.organizer, Client()):
            self.assertIn(self.fetch(url, browser).status_code, (401, 404))
        with event_scope(self.event):
            Assignment.objects.create(event=self.event, giver=luis, receiver=self.ana)
        self.assertEqual(self.fetch(url, luis_browser).status_code, 200)
        self.assertEqual(self.fetch(url, other).status_code, 404)

    def test_an_image_of_another_event_is_not_found(self):
        self.save_gifts(gifts=[GIFT, BLANK, BLANK], image_1=image_file())
        outsider = Client()
        self.joined(outsider, self.business(Client(), email="otra@example.com"))
        self.assertEqual(self.fetch(self.image(), outsider).status_code, 404)

    def test_odd_names_open_nothing(self):
        for name in ("", "../x", "nada.webp", "\x00"):
            with self.subTest(name):
                self.assert_refused(self.get("participant/gift-image", name=name), "Imagen: ")
        self.assert_refused(self.get("participant/gift-image", name=f"{'0' * 32}.webp"), "No se encontró", 404)

    def test_files_can_only_be_read_by_the_app(self):
        previous = os.umask(0)
        try:
            self.save_gifts(gifts=[GIFT, BLANK, BLANK], image_1=image_file())
        finally:
            os.umask(previous)
        folder = Path(MEDIA) / "gifts"
        self.assertEqual(folder.stat().st_mode & 0o777, 0o700)
        self.assertEqual(next(folder.iterdir()).stat().st_mode & 0o777, 0o600)

    def test_a_bad_image_changes_nothing_and_an_image_needs_a_named_gift(self):
        self.save_gifts(gifts=[GIFT, BLANK, BLANK], image_1=image_file())
        before = self.me().json()["gifts"]
        self.assert_refused(self.save_gifts(gifts=[GIFT | {"title": "Otro"}, BLANK, BLANK], image_1=SimpleUploadedFile("x.jpg", b"nada")), "Opción 1: ")
        self.assert_refused(self.save_gifts(gifts=[GIFT, BLANK, BLANK], image_2=image_file()), "Opción 2: ")
        self.assertEqual(self.me().json()["gifts"], before)
        self.assertEqual(len(self.files()), 1)

    def test_clearing_a_place_or_rejecting_the_person_deletes_the_files(self):
        self.save_gifts(gifts=[GIFT, GIFT, BLANK], image_1=image_file(), image_2=image_file())
        self.save_gifts(gifts=[BLANK, GIFT, BLANK])
        self.assertEqual(len(self.files()), 1)
        with self.captureOnCommitCallbacks(execute=True):
            self.assert_ok(self.organize("reject", {"id": self.ana.pk}))
        self.assertEqual(self.files(), [])
