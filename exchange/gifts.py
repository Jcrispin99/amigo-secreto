"""A participant's list: three places, each with an optional private image."""
from django.core.exceptions import ValidationError
from django.core.files.storage import default_storage
from django.db import transaction
from django.db.models import Q
from django.utils.translation import gettext_lazy as _
from business.forms import validated
from business.http import require
from .forms import GiftForm
from .images import normalized_image
from .models import Assignment, Gift

SLOTS = 3
FOLDER = "gifts/"


def in_draw(participant):
    return Assignment.objects.filter(giver=participant).exists()


def is_blank(gift):
    return not any(str(gift.get(field) or "").strip() for field in ("title", "description", "url", "price"))


def for_slot(slot, check, value):
    try:
        return check(value)
    except ValidationError as error:
        raise ValidationError([_("Opción {number}: {problem}").format(number=slot, problem=message) for message in error.messages])


def filled_slots(data, files):
    """Validate the three places; blank ones are empty. At least one gift is needed to take part."""
    require(isinstance(data, list) and len(data) == SLOTS, _("Envía las tres casillas de regalo, aunque alguna esté vacía."))
    require(all(isinstance(gift, dict) for gift in data), _("Cada casilla debe incluir los datos de su regalo."))
    gifts = {slot: for_slot(slot, lambda values: validated(GiftForm, values), gift)
             for slot, gift in enumerate(data, 1) if not is_blank(gift) or f"image_{slot}" in files}
    require(gifts, _("Agrega al menos un regalo para participar."))
    return gifts


def discard_images(gifts):
    """Delete the files only once the database change is committed."""
    names = [gift.image.name for gift in gifts if gift.image]
    transaction.on_commit(lambda: [default_storage.delete(name) for name in names])


def store_gift(participant, slot, values, image):
    replace = values.pop("remove_image") or image is not None
    gift, _ = Gift.objects.update_or_create(event_id=participant.event_id, participant=participant, slot=slot, defaults=values)
    if replace:
        discard_images([gift])
        gift.image = image or ""
        gift.save(update_fields=["image"])


def save_gifts(participant, data, files):
    require(not in_draw(participant), _("Tu lista quedó fija porque tu amigo secreto ya la está usando."))
    gifts = filled_slots(data, files)
    images = {slot: for_slot(slot, normalized_image, files[f"image_{slot}"]) for slot in gifts if f"image_{slot}" in files}
    cleared = participant.gifts.exclude(slot__in=gifts)
    discard_images(cleared)
    cleared.delete()
    for slot, values in gifts.items():
        store_gift(participant, slot, values, images.get(slot))


def visible_image(participant, name):
    """Only the owner and the person who gives to them may open an image."""
    owners = Q(participant=participant) | Q(participant__received_assignment__giver=participant)
    return Gift.objects.filter(owners).exclude(image="").get(image=FOLDER + name).image
