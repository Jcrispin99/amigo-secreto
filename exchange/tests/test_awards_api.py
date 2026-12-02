"""Proposing «the most …» and voting once in each category."""
from unittest.mock import patch
from django.test import Client
from exchange.models import Category, Nomination
from exchange.scope import event_scope
from exchange.tests.api import EventCase


class AwardsCase(EventCase):
    def setUp(self):
        super().setUp()
        (self.ana, self.ana_browser), (self.luis, self.luis_browser) = self.ready("ana"), self.ready("luis")
        self.rosa, self.rosa_browser = self.ready("rosa")

    def propose(self, title="El más dormilón", browser=None):
        return self.post("participant/propose", {"title": title}, browser or self.ana_browser)

    def vote(self, category, nominee, browser=None):
        return self.post("participant/vote", {"category_id": category, "nominee_id": nominee.pk}, browser or self.ana_browser)

    def board(self):
        return self.assert_ok(self.get("organizer/state", self.organizer))["awards"]

    def view(self, browser=None):
        return self.assert_ok(self.me(browser or self.ana_browser))["awards"]

    def category(self, title="El más dormilón"):
        """A category ready for voting. Returns its id."""
        self.assert_ok(self.organize("add-category", {"title": title}))
        return self.board()["categories"][-1]["id"]


class ProposalTests(AwardsCase):
    def test_a_proposal_waits_for_the_organizer_before_anyone_sees_it(self):
        self.assert_ok(self.propose("  El más   dormilón "))
        self.assertEqual(self.view(), {"published": False, "categories": []})
        proposal = self.board()["categories"][0]
        self.assertEqual((proposal["title"], proposal["approved"], proposal["votes"]), ("El más dormilón", False, 0))
        self.assert_ok(self.organize("approve-category", {"id": proposal["id"]}))
        self.assertEqual(self.view(self.luis_browser)["categories"],
                         [{"id": proposal["id"], "title": "El más dormilón", "votes": 0, "my_vote": None}])

    def test_the_same_category_exists_once_whatever_its_capitals(self):
        self.propose()
        self.assert_refused(self.propose("EL MÁS DORMILÓN", self.luis_browser), "Esa categoría ya existe")
        self.assert_refused(self.organize("add-category", {"title": "el más dormilón"}), "Esa categoría ya existe")

    def test_letters_that_grow_in_lower_case_fit(self):
        self.assert_ok(self.propose("ΐ" * 80))
        self.assert_refused(self.propose("ΐ" * 80), "Esa categoría ya existe")
        self.assert_ok(self.propose("ﬃ" * 80))

    def test_the_way_accents_are_typed_does_not_matter(self):
        self.propose("Más")
        self.assert_refused(self.propose("Ma\u0301s"), "Esa categoría ya existe")

    def test_a_proposal_needs_a_name(self):
        for title in ("", "   ", "x" * 81):
            with self.subTest(title):
                self.assert_refused(self.propose(title), "Categoría: ")

    def test_there_is_a_limit_so_nobody_floods_the_organizer(self):
        with patch("exchange.awards.MAX_CATEGORIES", 2):
            self.assert_ok(self.propose("A"))
            self.assert_ok(self.propose("B"))
            self.assert_refused(self.propose("C"), "Ya hay 2 categorías")

    def test_the_organizer_adds_and_removes(self):
        category = self.category()
        self.assertEqual(len(self.view()["categories"]), 1)
        self.vote(category, self.luis)
        self.assert_ok(self.organize("remove-category", {"id": category}))
        self.assertEqual(self.view()["categories"], [])
        self.assert_refused(self.organize("remove-category", {"id": category}), "No se encontró", 404)

    def test_only_approved_people_propose_vote_or_see(self):
        pending, browser = self.ready("maria", approved=False)
        category = self.category()
        self.assert_refused(self.propose("Otra", browser), "Tu organizador aún debe aprobarte", 403)
        self.assert_refused(self.vote(category, self.luis, browser), "Tu organizador aún debe aprobarte", 403)
        self.assertEqual(self.view(browser)["categories"], [])
        self.assert_refused(self.propose(browser=Client()), "Ingresa", 401)

    def test_only_the_organizer_decides(self):
        for path in ("add-category", "approve-category", "remove-category", "publish-awards"):
            with self.subTest(path):
                self.assert_refused(self.post(f"organizer/{path}", {"id": 1, "title": "x"}, self.ana_browser), "Ingresa", 401)

    def test_another_business_sees_and_changes_nothing(self):
        category = self.category()
        mine, self.organizer = self.organizer, Client()
        self.business(self.organizer, email="otra@example.com")
        self.assertEqual(self.board()["categories"], [])
        self.assert_refused(self.organize("remove-category", {"id": category}), "No se encontró", 404)
        self.assert_refused(self.organize("approve-category", {"id": category}), "No se encontró", 404)
        self.category()
        self.organizer = mine
        self.assertEqual(len(self.board()["categories"]), 1)


class VoteTests(AwardsCase):
    def setUp(self):
        super().setUp()
        self.sleepy = self.category()

    def test_one_vote_in_each_category(self):
        hard_worker = self.category("El más empeñoso")
        self.assert_ok(self.vote(self.sleepy, self.luis))
        self.assert_ok(self.vote(hard_worker, self.luis))
        self.assertEqual([(c["title"], c["votes"], c["my_vote"]) for c in self.view()["categories"]],
                         [("El más dormilón", 1, "Luis Soto"), ("El más empeñoso", 1, "Luis Soto")])
        self.assertIsNone(self.view(self.luis_browser)["categories"][0]["my_vote"])

    def test_a_vote_is_final(self):
        self.vote(self.sleepy, self.luis)
        self.assert_refused(self.vote(self.sleepy, self.rosa), "Ya votaste en esta categoría")
        self.assert_refused(self.vote(self.sleepy, self.luis), "Ya votaste en esta categoría")
        self.assertEqual(self.view()["categories"][0]["votes"], 1)

    def test_nobody_votes_for_themselves(self):
        self.assert_refused(self.vote(self.sleepy, self.ana), "No puedes votar por ti")

    def test_only_approved_people_and_categories_receive_votes(self):
        pending, _ = self.ready("maria", approved=False)
        self.assert_refused(self.vote(self.sleepy, pending), "No se encontró", 404)
        self.propose("El más alegre")
        waiting = self.board()["categories"][-1]["id"]
        self.assert_refused(self.vote(waiting, self.luis), "No se encontró", 404)

    def test_a_vote_cannot_reach_another_event(self):
        browser = Client()
        outsider = self.joined(browser, self.business(Client(), email="otra@example.com"))
        self.assert_refused(self.vote(self.sleepy, outsider), "No se encontró", 404)

    def test_who_voted_for_whom_is_never_sent(self):
        self.vote(self.sleepy, self.luis)
        self.assertEqual(set(self.board()["categories"][0]), {"id", "title", "approved", "votes"})
        self.assertEqual(set(self.view(self.rosa_browser)["categories"][0]), {"id", "title", "votes", "my_vote"})

    def test_withdrawing_an_approval_removes_the_votes_given_and_received(self):
        self.vote(self.sleepy, self.luis)
        self.vote(self.sleepy, self.ana, self.luis_browser)
        self.vote(self.sleepy, self.ana, self.rosa_browser)
        self.assert_ok(self.organize("approve", {"id": self.luis.pk, "approved": False}))
        self.assertEqual(self.view()["categories"][0]["votes"], 1)
        self.assert_ok(self.organize("reject", {"id": self.luis.pk}))

    def test_a_person_can_vote_for_colleagues_only(self):
        self.ready("maria", approved=False)
        colleagues = self.me(self.ana_browser).json()["colleagues"]
        self.assertEqual(colleagues, [{"id": self.luis.pk, "name": "Luis Soto"}, {"id": self.rosa.pk, "name": "Rosa Soto"}])


class ResultTests(AwardsCase):
    def setUp(self):
        super().setUp()
        self.sleepy = self.category()

    def publish(self):
        return self.organize("publish-awards")

    def test_results_show_everyone_by_votes_and_who_won(self):
        self.vote(self.sleepy, self.luis)
        self.vote(self.sleepy, self.luis, self.rosa_browser)
        self.vote(self.sleepy, self.ana, self.luis_browser)
        self.assertNotIn("results", self.view()["categories"][0])
        self.assert_ok(self.publish())
        board = self.view()
        self.assertTrue(board["published"])
        self.assertEqual(board["categories"][0]["results"], [{"name": "Luis Soto", "votes": 2, "winner": True},
                                                             {"name": "Ana Soto", "votes": 1, "winner": False}])
        self.assertEqual(self.board()["categories"][0]["results"], board["categories"][0]["results"])

    def test_a_tie_has_several_winners_in_order_of_name(self):
        self.vote(self.sleepy, self.luis)
        self.vote(self.sleepy, self.ana, self.luis_browser)
        self.publish()
        self.assertEqual([(r["name"], r["winner"]) for r in self.view()["categories"][0]["results"]],
                         [("Ana Soto", True), ("Luis Soto", True)])

    def test_two_people_with_the_same_name_do_not_share_votes(self):
        other, _ = self.ready("luis2", name="Luis")
        self.vote(self.sleepy, self.luis)
        self.vote(self.sleepy, other, self.rosa_browser)
        self.publish()
        self.assertEqual([r["votes"] for r in self.view()["categories"][0]["results"]], [1, 1])

    def test_a_category_without_votes_has_no_winner(self):
        self.publish()
        self.assertEqual(self.view()["categories"][0]["results"], [])

    def test_publishing_is_once_and_needs_a_category(self):
        self.organize("remove-category", {"id": self.sleepy})
        self.propose("Pendiente")
        self.assert_refused(self.publish(), "al menos una categoría aprobada")
        self.organize("approve-category", {"id": self.board()["categories"][0]["id"]})
        self.assert_ok(self.publish())
        self.assert_refused(self.publish(), "Los resultados ya se publicaron")

    def test_nothing_changes_after_publishing(self):
        self.vote(self.sleepy, self.luis)
        self.publish()
        for response in (self.propose("Otra"), self.vote(self.sleepy, self.luis, self.rosa_browser),
                         self.organize("add-category", {"title": "Otra"}), self.organize("remove-category", {"id": self.sleepy}),
                         self.organize("approve-category", {"id": self.sleepy})):
            self.assert_refused(response, "Los resultados ya se publicaron")

    def test_people_in_the_results_stay(self):
        self.vote(self.sleepy, self.luis)
        self.publish()
        for person in (self.ana, self.luis):
            self.assert_ok(self.organize("approve", {"id": person.pk, "approved": False}))
            self.assert_refused(self.organize("reject", {"id": person.pk}), "aparece en los resultados")
        with event_scope(self.event):
            self.assertEqual((Category.objects.count(), Nomination.objects.count()), (1, 1))
