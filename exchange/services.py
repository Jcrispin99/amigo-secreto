from business.attempts import attempt
from business.http import require
from . import awards
from .gifts import discard_images, in_draw
from .models import Participant
from .pins import is_easy, random_pin
from .scope import event_scope
from django.utils.translation import gettext_lazy as _


def require_good_pin(pin, code):
    require(not is_easy(pin, code), _("Clave: Es fácil de adivinar. Elige otra."))


def register_participant(event, code, first_name, last_name, pin):
    require(event.registration == "open", _("Las inscripciones ya están cerradas."))
    require_good_pin(pin, code)
    with event_scope(event):
        require(not Participant.objects.filter(code=code).exists(), _("Este código ya está inscrito. Entra con tu clave."))
        participant = Participant(event=event, code=code, first_name=first_name, last_name=last_name)
        participant.set_pin(pin)
    return participant


def sign_in(event, code, pin):
    with event_scope(event):
        participant = Participant.objects.select_for_update().filter(code=code).first()
        problem = attempt(participant, pin)
    require(problem is None, problem)
    return participant


def change_pin(participant, current_pin, pin):
    """Returns the problem instead of raising it, so the failed attempt is kept."""
    require_good_pin(pin, participant.code)
    require(pin != current_pin, _("Clave: Elige una distinta de la actual."))
    participant = Participant.objects.select_for_update().get(pk=participant.pk)
    problem = attempt(participant, current_pin)
    if problem is None:
        participant.set_pin(pin)
    return participant, problem


def reset_pin(id):
    """Returns a PIN the organizer hands over; whoever enters with it must choose their own."""
    participant = Participant.objects.select_for_update().get(pk=id)
    pin = random_pin(participant.code)
    participant.set_pin(pin, temporary=True)
    return pin


def approve_participant(event, id, approved):
    participant = Participant.objects.get(pk=id)
    require(approved or not in_draw(participant), _("Esta persona ya está en el sorteo; no se puede retirar."))
    participant.approved = approved
    participant.save(update_fields=["approved"])
    if not approved:
        awards.withdraw(event, participant)


def reject_participant(id):
    """Remove a pending registration, so its code is free again."""
    participant = Participant.objects.get(pk=id)
    require(not participant.approved, _("Solo puedes rechazar inscripciones pendientes. Primero retira la aprobación."))
    require(not awards.votes_of(participant).exists(), _("Esta persona aparece en los resultados de «Los más»; no se puede borrar."))
    discard_images(participant.gifts.all())
    participant.delete()


def change_event(event, **values):
    for field, value in values.items():
        setattr(event, field, value)
    event.save(update_fields=list(values))
