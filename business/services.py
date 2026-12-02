from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from .attempts import attempt
from .http import require
from .models import Event, Membership, Organization, User


@transaction.atomic
def register_business(business, email, password):
    user = User.objects.create_user(email, password)
    organization = Organization.objects.create(name=business)
    Membership.objects.create(user=user, organization=organization)
    Event.objects.create(organization=organization, name=_("Amigo secreto {year}").format(year=timezone.localdate().year))
    return user


def sign_in(email, password):
    with transaction.atomic():
        user = User.objects.select_for_update().filter(email=email, is_active=True).first()
        problem = attempt(user, password)
    require(problem is None, problem)
    return user
