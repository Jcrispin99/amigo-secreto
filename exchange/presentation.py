from urllib.parse import urlencode
from django.db.models import Count, Exists, OuterRef
from business.models import CURRENCIES
from .awards import is_published, ranking
from .billing import billing_data
from .gifts import FOLDER
from .models import Assignment, Category, DraftPair, DrawRule, Participant


def event_data(event):
    return {"name": event.name, "business": event.organization.name, "date": event.exchange_date, "budget": str(event.budget),
            "currency": event.currency, "registration": event.registration, "theme": event.theme,
            "reveal": event.reveal, "welcome": event.welcome}


def invitation_data(event):
    return {"business": event.organization.name, "event": event.name, "registration": event.registration, "theme": event.theme,
            "welcome": event.welcome}


def person(participant):
    return {"id": participant.pk, "name": participant.name}


def image_url(image):
    return "/api/participant/gift-image?" + urlencode({"name": image.name.removeprefix(FOLDER)}) if image else None


def gift_list(participant):
    return [{"slot": gift.slot, "title": gift.title, "description": gift.description, "url": gift.url, "price": gift.price,
             "image": image_url(gift.image)} for gift in participant.gifts.all()]


def recipient_data(participant):
    assignment = Assignment.objects.filter(giver=participant).select_related("receiver").first()
    return assignment and {**person(assignment.receiver), "gifts": gift_list(assignment.receiver)}


def colleagues(participant):
    """The people to vote for. Whoever has the link can register, so names are shown only after approval."""
    if not participant.approved:
        return []
    others = Participant.objects.filter(approved=True).exclude(pk=participant.pk)
    return [person(other) for other in others.order_by("first_name", "last_name", "pk")]


def category_data(event, category):
    """Who voted for whom is never sent: only totals, and names once the results are published."""
    nominees = [nomination.nominee for nomination in category.nominations.all()]
    data = {"id": category.pk, "title": category.title, "votes": len(nominees)}
    return data | {"results": ranking(nominees)} if is_published(event) else data


def ballot(event, participant):
    mine = {n.category_id: n.nominee.name for n in participant.nominations_made.select_related("nominee")}
    categories = Category.objects.filter(approved=True).prefetch_related("nominations__nominee") if participant.approved else []
    return {"published": is_published(event),
            "categories": [{**category_data(event, c), "my_vote": mine.get(c.pk)} for c in categories]}


def awards_board(event):
    categories = Category.objects.prefetch_related("nominations__nominee")
    return {"published": is_published(event), "categories": [{**category_data(event, c), "approved": c.approved} for c in categories]}


def participant_state(event, participant):
    return {"event": event_data(event), "invite": event.invite_code,
            "me": {**person(participant), "approved": participant.approved, "must_change_pin": participant.pin_temporary},
            "gifts": gift_list(participant), "recipient": recipient_data(participant), "colleagues": colleagues(participant),
            "awards": ballot(event, participant)}


def roster_data():
    drawn = Exists(Assignment.objects.filter(giver=OuterRef("pk")))
    people = Participant.objects.annotate(gift_count=Count("gifts"), drawn=drawn).order_by("pk")
    return [{**person(p), "code": p.code, "approved": p.approved, "gift_count": p.gift_count, "drawn": p.drawn} for p in people]


def pair(row):
    return {"giver": person(row.giver), "receiver": person(row.receiver)}


def organizer_state(event):
    people = ("giver", "receiver")
    return {"event": event_data(event), "invite": event.invite_code, "currencies": CURRENCIES, "roster": roster_data(),
            "billing": billing_data(event), "awards": awards_board(event),
            "rules": [{"id": rule.pk, "kind": rule.kind, **pair(rule)} for rule in DrawRule.objects.select_related(*people)],
            "draft": [pair(row) for row in DraftPair.objects.select_related(*people)]}
