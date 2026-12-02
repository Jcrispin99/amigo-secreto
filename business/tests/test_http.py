import json
from django.test import Client
from business.tests.api import BUSINESS, ApiCase


class HttpTests(ApiCase):
    def test_only_the_expected_method_is_accepted(self):
        self.assert_refused(self.get("organizer/login"), "Método", 405)
        self.assert_refused(self.post("session"), "Método", 405)

    def test_forms_need_the_token_of_this_page(self):
        browser = Client(enforce_csrf_checks=True)
        self.assert_refused(self.post("organizer/register", BUSINESS, browser), "Recarga la página", 403)
        token = self.get("session", browser).json()["csrfToken"]
        response = browser.post("/api/organizer/register", json.dumps(BUSINESS), content_type="application/json", headers={"X-CSRFToken": token})
        self.assertEqual(response.status_code, 201)

    def test_the_page_knows_how_many_people_are_free(self):
        self.assertEqual(self.get("session").json()["free_people"], 20)

    def test_broken_bodies_are_refused(self):
        for body in (b"{", b"\xff", b"[1]", b'"x"', b'{"business": "\\ud800"}'):
            with self.subTest(body):
                response = self.client.post("/api/organizer/login", body, content_type="application/json")
                self.assert_refused(response, "La solicitud no es válida")

    def test_an_empty_body_is_an_empty_form(self):
        response = self.client.post("/api/organizer/login", b"", content_type="application/json")
        self.assert_refused(response, "Correo: Este campo es obligatorio.")
