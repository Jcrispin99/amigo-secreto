import tempfile
from pathlib import Path
from django.conf import settings
from django.test import TestCase, override_settings


class PageTests(TestCase):
    """Every address people open shows the same page; the page decides what to draw."""

    def test_the_addresses_people_open_show_the_page(self):
        with tempfile.TemporaryDirectory() as folder:
            (Path(folder) / "index.html").write_text("<title>Amigo secreto</title>")
            templates = [settings.TEMPLATES[0] | {"DIRS": [folder]}]
            with override_settings(TEMPLATES=templates):
                for path in ("/", "/i/codigo_de-invitacion", "/pago/referencia_de-pago"):
                    with self.subTest(path):
                        self.assertContains(self.client.get(path), "Amigo secreto")

    def test_other_addresses_do_not_exist(self):
        for path in ("/otra", "/i/", "/pago/a/b", "/media/gifts/x.webp", "/api/otra"):
            with self.subTest(path):
                self.assertEqual(self.client.get(path).status_code, 404)
