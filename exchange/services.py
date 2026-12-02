from business.attempts import attempt
from business.http import require
from .models import Participant
from .pins import is_easy, random_pin
from .scope import event_scope


def require_good_pin(pin, document):
    require(not is_easy(pin, document), "Clave: Es fácil de adivinar. Elige otra.")


def register_participant(event, dni, first_name, last_name, pin):
    require(event.registration == "open", "Las inscripciones ya están cerradas.")
    require_good_pin(pin, dni)
    with event_scope(event):
        require(not Participant.objects.filter(document=dni).exists(), "Este DNI ya está inscrito. Entra con tu clave.")
        participant = Participant(event=event, document=dni, first_name=first_name, last_name=last_name)
        participant.set_pin(pin)
    return participant


def sign_in(event, dni, pin):
    with event_scope(event):
        participant = Participant.objects.select_for_update().filter(document=dni).first()
        problem = attempt(participant, pin)
    require(problem is None, problem)
    return participant


def change_pin(participant, current_pin, pin):
    """Returns the problem instead of raising it, so the failed attempt is kept."""
    require_good_pin(pin, participant.document)
    require(pin != current_pin, "Clave: Elige una distinta de la actual.")
    participant = Participant.objects.select_for_update().get(pk=participant.pk)
    problem = attempt(participant, current_pin)
    if problem is None:
        participant.set_pin(pin)
    return participant, problem


def reset_pin(id):
    """Returns a PIN the organizer hands over; whoever enters with it must choose their own."""
    participant = Participant.objects.select_for_update().get(pk=id)
    pin = random_pin(participant.document)
    participant.set_pin(pin, temporary=True)
    return pin
