"""«The most …»: people propose categories, the organizer approves them, and each person votes once in each."""
from collections import Counter
from business.http import require
from django.core.exceptions import PermissionDenied
from django.db.models import Q
from django.utils.translation import gettext_lazy as _
from .models import Category, Nomination, Participant, title_key

MAX_CATEGORIES = 40


def is_published(event):
    return event.awards == "published"


def require_open(event):
    require(not is_published(event), _("Los resultados ya se publicaron; no se puede cambiar nada."))


def require_approved(participant):
    if not participant.approved:
        raise PermissionDenied(_("Tu organizador aún debe aprobarte."))


def add_category(event, title, approved):
    require_open(event)
    require(not Category.objects.filter(title_key=title_key(title)).exists(), _("Esa categoría ya existe o espera la aprobación del organizador."))
    require(Category.objects.count() < MAX_CATEGORIES, _("Ya hay {number} categorías. No se pueden agregar más.").format(number=MAX_CATEGORIES))
    Category.objects.create(event=event, title=title, approved=approved)


def propose(event, participant, title):
    require_approved(participant)
    add_category(event, title, approved=False)


def approve_category(event, id):
    require_open(event)
    category = Category.objects.get(pk=id)
    category.approved = True
    category.save()


def remove_category(event, id):
    require_open(event)
    Category.objects.get(pk=id).delete()


def vote(event, participant, category_id, nominee_id):
    """One final vote per person in each category."""
    require_open(event)
    require_approved(participant)
    category = Category.objects.get(pk=category_id, approved=True)
    nominee = Participant.objects.get(pk=nominee_id, approved=True)
    require(nominee.pk != participant.pk, _("No puedes votar por ti."))
    require(not category.nominations.filter(nominator=participant).exists(), _("Ya votaste en esta categoría. Tu voto es definitivo."))
    Nomination.objects.create(event=event, category=category, nominator=participant, nominee=nominee)


def publish(event):
    """Show the results and close everything. Proposals nobody approved are dropped."""
    require_open(event)
    require(Category.objects.filter(approved=True).exists(), _("Primero debe haber al menos una categoría aprobada."))
    Category.objects.filter(approved=False).delete()
    event.awards = "published"
    event.save(update_fields=["awards"])


def votes_of(participant):
    return Nomination.objects.filter(Q(nominator=participant) | Q(nominee=participant))


def withdraw(event, participant):
    """Whoever is no longer approved neither votes nor receives votes. Published results stay."""
    if not is_published(event):
        votes_of(participant).delete()


def ranking(nominees):
    """Everyone with votes, most voted first. A tie has several winners."""
    votes = Counter(nominees)
    top = max(votes.values(), default=None)
    return [{"name": person.name, "votes": count, "winner": count == top}
            for person, count in sorted(votes.items(), key=lambda item: (-item[1], item[0].name.casefold()))]
