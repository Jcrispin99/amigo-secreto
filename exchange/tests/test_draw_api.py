"""The organizer sets rules, previews a private draft and publishes it. These events are small, so they are free."""
from exchange.models import Assignment, Gift
from exchange.scope import event_scope
from exchange.tests.api import GIFT, BLANK, EventCase


class DrawCase(EventCase):
    NAMES = ("ana", "luis", "carla", "pedro")

    def setUp(self):
        super().setUp()
        self.people = {name: self.ready(name)[0] for name in self.NAMES}
        self.ana, self.luis, self.carla, self.pedro = self.people.values()

    def preview(self):
        return self.organize("draw-preview")

    def publish(self):
        return self.organize("draw-publish")

    def state(self):
        return self.assert_ok(self.get("organizer/state", self.organizer))

    def draft(self):
        return {pair["giver"]["id"]: pair["receiver"]["id"] for pair in self.state()["draft"]}

    def rule(self, kind, giver, receiver):
        return self.organize("add-rule", {"kind": kind, "giver_id": giver.pk, "receiver_id": receiver.pk})

    def published(self):
        with event_scope(self.event):
            return dict(Assignment.objects.values_list("giver_id", "receiver_id"))

    def view(self, name):
        browser = self.client_class()
        self.assert_ok(self.enter(browser, code=name))
        return self.me(browser).json()


class PublishTests(DrawCase):
    def test_a_draft_is_one_circle_and_private_until_published(self):
        self.assert_ok(self.preview())
        draft = self.draft()
        self.assertEqual(set(draft), {person.pk for person in self.people.values()})
        seen, current = [], self.ana.pk
        for _ in draft:
            current = draft[current]
            seen.append(current)
        self.assertEqual(set(seen), set(draft))
        self.assertIsNone(self.view("ana")["recipient"])
        self.assertNotIn("draft", self.view("ana"))
        self.assert_ok(self.publish())
        self.assertEqual(self.published(), draft)
        self.assertEqual(self.state()["draft"], [])
        recipient = self.view("ana")["recipient"]
        self.assertEqual(recipient["id"], draft[self.ana.pk])
        self.assertEqual([gift["title"] for gift in recipient["gifts"]], [GIFT["title"]] * 3)

    def test_published_pairs_are_not_shown_to_the_organizer(self):
        self.preview()
        self.publish()
        state = self.state()
        self.assertEqual((state["draft"], "assignments" in state), ([], False))
        self.assertTrue(all(set(p) == {"id", "name", "code", "approved", "gift_count", "drawn"} and p["drawn"] for p in state["roster"]))

    def test_publishing_needs_a_draft_and_happens_once(self):
        self.assert_refused(self.publish(), "Primero previsualiza")
        self.preview()
        self.assert_ok(self.publish())
        self.assert_refused(self.publish(), "Primero previsualiza")
        self.assertEqual(len(self.published()), 4)

    def test_a_draft_is_stale_when_who_is_ready_changes(self):
        self.preview()
        maria, _ = self.ready("maria")
        self.assert_refused(self.publish(), "Vuelve a previsualizar")
        with event_scope(self.event):
            Gift.objects.filter(participant=maria, slot=3).delete()
        self.assert_ok(self.publish())
        self.assertNotIn(maria.pk, self.published())

    def test_four_people_are_the_smallest_round(self):
        self.organize("approve", {"id": self.ana.pk, "approved": False})
        self.assert_refused(self.preview(), "al menos 4 personas")
        self.organize("approve", {"id": self.ana.pk, "approved": True})
        self.assert_ok(self.preview())

    def test_only_approved_people_with_three_gifts_enter(self):
        pending, _ = self.ready("maria", approved=False)
        missing, _ = self.ready("jose", gifts=[GIFT, GIFT, BLANK])
        self.preview()
        self.assertFalse({pending.pk, missing.pk} & set(self.draft()))

    def test_a_new_preview_replaces_the_draft(self):
        self.preview()
        self.assert_ok(self.preview())
        self.assertEqual(len(self.draft()), 4)

    def test_another_business_neither_sees_nor_draws_these_people(self):
        self.preview()
        mine, self.organizer = self.organizer, self.client_class()
        self.business(self.organizer, email="otra@example.com")
        self.assertEqual(self.state()["draft"], [])
        self.assert_refused(self.publish(), "Primero previsualiza")
        self.assert_refused(self.preview(), "al menos 4 personas")
        self.organizer = mine
        self.assertEqual(len(self.draft()), 4)

    def test_people_in_the_draw_keep_their_approval(self):
        self.preview()
        self.publish()
        self.assert_refused(self.organize("approve", {"id": self.ana.pk, "approved": False}), "ya está en el sorteo")

    def test_only_the_organizer_draws(self):
        for path in ("draw-preview", "draw-publish", "add-rule", "remove-rule"):
            with self.subTest(path):
                self.assert_refused(self.post(f"organizer/{path}"), "Ingresa", 401)


class SecondRoundTests(DrawCase):
    def test_latecomers_make_their_own_circle_and_earlier_pairs_stay(self):
        self.preview()
        self.publish()
        first = self.published()
        late = {self.ready(name)[0].pk for name in ("maria", "jose", "rosa", "juan")}
        reference = self.assert_ok(self.organize("checkout"))["url"].removeprefix("/pago/")
        self.assert_ok(self.organize("test-payment", {"reference": reference, "approved": True}))
        self.assert_ok(self.preview())
        self.assertEqual(set(self.draft()), late)
        self.assert_ok(self.publish())
        self.assertEqual({giver: receiver for giver, receiver in self.published().items() if giver not in late}, first)


class RuleTests(DrawCase):
    def test_previews_follow_the_rules(self):
        self.assert_ok(self.rule("avoid", self.luis, self.ana))
        self.assert_ok(self.rule("force", self.carla, self.luis))
        self.assertEqual([(r["kind"], r["giver"]["name"], r["receiver"]["name"]) for r in self.state()["rules"]],
                         [("avoid", "Ana Soto", "Luis Soto"), ("force", "Carla Soto", "Luis Soto")])
        for _ in range(10):
            self.assert_ok(self.preview())
            draft = self.draft()
            self.assertEqual(draft[self.carla.pk], self.luis.pk)
            self.assertNotEqual(draft[self.luis.pk], self.ana.pk)
            self.assertNotEqual(draft[self.ana.pk], self.luis.pk)

    def test_rules_are_checked_when_added(self):
        self.assert_refused(self.rule("avoid", self.ana, self.ana), "dos personas distintas")
        self.assert_refused(self.rule("otra", self.ana, self.luis), "Regla: ")
        self.assert_ok(self.rule("force", self.ana, self.luis))
        self.assert_ok(self.rule("force", self.ana, self.luis))
        self.assert_refused(self.rule("avoid", self.luis, self.ana), "contraria")
        self.assert_refused(self.rule("force", self.ana, self.carla), "Ana Soto ya tiene a quién regalarle")
        self.assert_refused(self.rule("force", self.carla, self.luis), "debe regalarle a Luis Soto")
        self.assert_ok(self.rule("avoid", self.carla, self.pedro))
        self.assert_ok(self.rule("avoid", self.pedro, self.carla))
        self.assertEqual(len(self.state()["rules"]), 2)

    def test_any_change_of_rules_discards_the_draft(self):
        self.preview()
        self.rule("avoid", self.ana, self.luis)
        self.assertEqual(self.draft(), {})
        self.preview()
        rule = self.state()["rules"][0]["id"]
        self.assert_ok(self.organize("remove-rule", {"id": rule}))
        self.assertEqual((self.draft(), self.state()["rules"]), ({}, []))
        self.assert_refused(self.organize("remove-rule", {"id": rule}), "No se encontró", 404)

    def test_rules_do_not_touch_people_already_drawn(self):
        self.preview()
        self.publish()
        late, _ = self.ready("maria")
        self.assert_refused(self.rule("avoid", self.ana, late), "Ana Soto ya está en el sorteo")

    def test_a_forced_pair_waits_for_both_but_an_avoided_pair_does_not(self):
        maria, _ = self.ready("maria", gifts=[GIFT, BLANK, BLANK])
        self.assert_ok(self.rule("avoid", self.luis, maria))
        self.assert_ok(self.preview())
        self.assert_ok(self.rule("force", self.ana, maria))
        self.assert_refused(self.preview(), "Maria Soto aún no puede entrar")

    def test_impossible_rules_are_explained(self):
        for other in (self.luis, self.carla, self.pedro):
            self.assert_ok(self.rule("avoid", self.ana, other))
        self.assert_refused(self.preview(), "No se encontró un sorteo")
        self.assertEqual(self.draft(), {})

    def test_a_rule_cannot_name_someone_of_another_business(self):
        self.organizer = self.client_class()
        self.business(self.organizer, email="otra@example.com")
        self.assert_refused(self.rule("avoid", self.ana, self.luis), "No se encontró", 404)
