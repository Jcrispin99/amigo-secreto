"""Every sentence the server shows exists in every language, and each visitor gets theirs."""
import ast
import re
from pathlib import Path
from django.conf import settings
from django.test import SimpleTestCase
from django.utils.translation import trans_real
from business.tests.api import ApiCase, BUSINESS

SPEAKERS = {"require", "refused", "ValidationError", "PermissionDenied", "ValueError"}
TRANSLATED = [code for code, _ in settings.LANGUAGES if code != settings.LANGUAGE_CODE]
PLACE = re.compile(r"\{(\w*)\}")


def source_files():
    for app in ("business", "exchange"):
        for path in sorted((settings.BASE_DIR / app).rglob("*.py")):
            if not {"migrations", "tests", "management"} & set(path.parts):
                yield path


def calls():
    for path in source_files():
        for node in ast.walk(ast.parse(path.read_text())):
            if isinstance(node, ast.Call):
                yield f"{path.relative_to(settings.BASE_DIR)}:{node.lineno}", getattr(node.func, "id", getattr(node.func, "attr", "")), node


def is_sentence(node):
    return isinstance(node, ast.JoinedStr) or (isinstance(node, ast.Constant) and isinstance(node.value, str))


def catalog(language):
    return trans_real.translation(language)._catalog


class CatalogTests(SimpleTestCase):
    def test_every_sentence_is_marked_for_translation(self):
        loose = [place for place, name, call in calls()
                 if (name in SPEAKERS and any(is_sentence(argument) for argument in call.args))
                 or any(keyword.arg == "label" and is_sentence(keyword.value) for keyword in call.keywords)]
        self.assertEqual(loose, [])

    def test_every_sentence_is_translated(self):
        sentences = [(place, call.args[0].value) for place, name, call in calls() if name == "_"]
        plurals = [(place, (call.args[0].value, 1)) for place, name, call in calls() if name == "ngettext"]
        self.assertGreater(len(sentences), 80)
        for language in TRANSLATED:
            missing = [(place, text) for place, text in sentences + plurals if text not in catalog(language)]
            self.assertEqual(missing, [], language)

    def test_translations_keep_the_places_to_fill(self):
        for language in TRANSLATED:
            for text, translated in catalog(language).items():
                sentence = text[0] if isinstance(text, tuple) else text
                if PLACE.search(sentence):
                    self.assertEqual(set(PLACE.findall(sentence)), set(PLACE.findall(translated)), sentence)


class VisitorTests(ApiCase):
    def wrong_login(self, language):
        data = {"email": "nadie@example.com", "password": "x"}
        return self.client.post("/api/organizer/login", data, content_type="application/json", HTTP_ACCEPT_LANGUAGE=language).json()["error"]

    def test_each_visitor_reads_their_language(self):
        self.assertIn("no coinciden", self.wrong_login("es-PE,es;q=0.9"))
        self.assertIn("do not match", self.wrong_login("en"))
        self.assertIn("não conferem", self.wrong_login("pt-BR"))
        self.assertIn("não conferem", self.wrong_login("pt"))
        self.assertIn("ne correspondent pas", self.wrong_login("fr-CA"))
        self.assertIn("non corrispondono", self.wrong_login("it"))
        self.assertIn("stimmen nicht überein", self.wrong_login("de-CH"))

    def test_the_country_does_not_change_the_language(self):
        self.assertIn("no coinciden", self.wrong_login("es-MX"))
        self.assertIn("do not match", self.wrong_login("en-JP"))
        self.assertIn("não conferem", self.wrong_login("pt-PT"))
        self.assertIn("não conferem", self.wrong_login("pt-AO"))

    def test_other_languages_read_spanish(self):
        self.assertIn("no coinciden", self.wrong_login("ja"))
        self.assertIn("no coinciden", self.wrong_login(""))

    def test_the_messages_of_forms_are_translated_too(self):
        response = self.client.post("/api/organizer/register", BUSINESS | {"email": "x", "password": "123"},
                                    content_type="application/json", HTTP_ACCEPT_LANGUAGE="en")
        self.assertIn("Email: Enter a valid email address.", response.json()["error"])
        self.assertIn("Password: This password is too short.", response.json()["error"])
