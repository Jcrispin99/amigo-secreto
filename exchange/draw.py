"""Rounds of the draw: rules, a private draft and publishing. Published pairs never change."""
from django.core.exceptions import ValidationError
from django.db.models import Count, Q
from django.utils.translation import gettext_lazy as _
from business.http import require
from .domain import make_assignments
from .gifts import SLOTS, in_draw
from .models import Assignment, DraftPair, DrawRule, Participant

MIN_ROUND = 4  # with two or three people, anyone can work out who gives to whom


def ready_ids():
    """Approved people with all their gifts who are not in a published round yet."""
    waiting = Participant.objects.filter(approved=True, assignment__isnull=True).annotate(gift_count=Count("gifts"))
    return set(waiting.filter(gift_count=SLOTS).values_list("id", flat=True))


def round_rules(ready):
    """Rules among this round's people. A forced link needs both people in the same round."""
    avoid, force = [], {}
    for rule in DrawRule.objects.select_related("giver", "receiver"):
        inside = (rule.giver_id in ready) + (rule.receiver_id in ready)
        waiting = rule.receiver if rule.giver_id in ready else rule.giver
        require(rule.kind == "avoid" or inside != 1,
                _("{giver} debe regalarle a {receiver}, pero {waiting} aún no puede entrar al sorteo (necesita aprobación y sus tres "
                  "regalos). Espera o quita la regla.").format(giver=rule.giver.name, receiver=rule.receiver.name, waiting=waiting.name))
        if inside == 2 and rule.kind == "force":
            force[rule.giver_id] = rule.receiver_id
        elif inside == 2:
            avoid.append((rule.giver_id, rule.receiver_id))
    return avoid, force


def discard_draft():
    DraftPair.objects.all().delete()


def preview(event):
    """Draft the next round following the rules. Nobody but the organizer sees it until it is published."""
    ready = ready_ids()
    require(len(ready) >= MIN_ROUND, _("Para sortear se necesitan al menos {people} personas aprobadas, con sus tres regalos y aún sin amigo "
                                       "secreto. Las parejas anteriores no cambian.").format(people=MIN_ROUND))
    avoid, force = round_rules(ready)
    try:
        pairs = make_assignments(sorted(ready), avoid=avoid, force=force)
    except ValueError as error:
        raise ValidationError(str(error))
    discard_draft()
    DraftPair.objects.bulk_create([DraftPair(event=event, giver_id=giver, receiver_id=receiver) for giver, receiver in pairs.items()])


def publish(event):
    pairs = list(DraftPair.objects.values_list("giver_id", "receiver_id"))
    require(pairs, _("Primero previsualiza el sorteo."))
    require({giver for giver, _ in pairs} == ready_ids(),
            _("El borrador quedó desactualizado porque cambió quién está listo para sortear. Vuelve a previsualizar."))
    Assignment.objects.bulk_create([Assignment(event=event, giver_id=giver, receiver_id=receiver) for giver, receiver in pairs])
    discard_draft()


def require_free_for_force(giver, receiver):
    forced = DrawRule.objects.filter(kind="force")
    require(not forced.filter(giver=giver).exclude(receiver=receiver).exists(),
            _("{name} ya tiene a quién regalarle por otra regla.").format(name=giver.name))
    require(not forced.filter(receiver=receiver).exclude(giver=giver).exists(),
            _("Otra persona ya debe regalarle a {name}.").format(name=receiver.name))


def add_rule(event, kind, giver_id, receiver_id):
    giver, receiver = Participant.objects.get(pk=giver_id), Participant.objects.get(pk=receiver_id)
    require(giver.pk != receiver.pk, _("Elige a dos personas distintas."))
    for person in (giver, receiver):
        require(not in_draw(person), _("{name} ya está en el sorteo; sus parejas no cambian.").format(name=person.name))
    between = DrawRule.objects.filter(Q(giver=giver, receiver=receiver) | Q(giver=receiver, receiver=giver))
    require(not between.exclude(kind=kind).exists(), _("Ya hay una regla contraria entre estas dos personas."))
    if kind == "avoid":
        giver, receiver = sorted((giver, receiver), key=lambda person: person.pk)
    else:
        require_free_for_force(giver, receiver)
    DrawRule.objects.get_or_create(event=event, kind=kind, giver=giver, receiver=receiver)
    discard_draft()


def remove_rule(id):
    DrawRule.objects.get(pk=id).delete()
    discard_draft()
