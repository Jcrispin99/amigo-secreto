"""One event's data. Every table has its event; the database hides and refuses any other event's rows.

A new table here needs the lock and the event-matching links of migration 0002, or StructureTests fail."""
from django.db import models
from business.models import Event


class Participant(models.Model):
    event = models.ForeignKey(Event, on_delete=models.PROTECT, related_name="+")
    document = models.CharField(max_length=8)
    first_name = models.CharField(max_length=80)
    last_name = models.CharField(max_length=80)
    approved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["event", "document"], name="one_document_per_event")]

    @property
    def name(self):
        return f"{self.first_name} {self.last_name}"


class Gift(models.Model):
    event = models.ForeignKey(Event, on_delete=models.PROTECT, related_name="+")
    participant = models.ForeignKey(Participant, on_delete=models.CASCADE, related_name="gifts")
    slot = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=100)
    description = models.CharField(max_length=300, blank=True)
    url = models.URLField(max_length=1000, blank=True)
    price = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    image = models.ImageField(upload_to="gifts/", blank=True)

    class Meta:
        ordering = ["slot"]
        constraints = [
            models.UniqueConstraint(fields=["participant", "slot"], name="one_gift_per_slot"),
            models.CheckConstraint(condition=models.Q(slot__gte=1, slot__lte=3), name="three_gift_slots"),
        ]


class Assignment(models.Model):
    """Published and final."""
    event = models.ForeignKey(Event, on_delete=models.PROTECT, related_name="+")
    giver = models.OneToOneField(Participant, on_delete=models.PROTECT, related_name="assignment")
    receiver = models.OneToOneField(Participant, on_delete=models.PROTECT, related_name="received_assignment")

    class Meta:
        constraints = [models.CheckConstraint(condition=~models.Q(giver=models.F("receiver")), name="no_self_gift")]


class DrawRule(models.Model):
    """"avoid" is mutual: neither gives to the other. "force" goes from giver to receiver."""
    event = models.ForeignKey(Event, on_delete=models.PROTECT, related_name="+")
    kind = models.CharField(max_length=5, choices=[("avoid", "No deben tocarse"), ("force", "Debe regalarle a")])
    giver = models.ForeignKey(Participant, on_delete=models.CASCADE, related_name="+")
    receiver = models.ForeignKey(Participant, on_delete=models.CASCADE, related_name="+")

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(fields=["kind", "giver", "receiver"], name="unique_draw_rule"),
            models.UniqueConstraint(fields=["giver"], condition=models.Q(kind="force"), name="one_forced_receiver"),
            models.UniqueConstraint(fields=["receiver"], condition=models.Q(kind="force"), name="one_forced_giver"),
            models.CheckConstraint(condition=~models.Q(giver=models.F("receiver")), name="rule_between_two_people"),
        ]


class DraftPair(models.Model):
    """Unpublished preview of the next round. Only organizers of a paid event may see it."""
    event = models.ForeignKey(Event, on_delete=models.PROTECT, related_name="+")
    giver = models.OneToOneField(Participant, on_delete=models.CASCADE, related_name="+")
    receiver = models.OneToOneField(Participant, on_delete=models.CASCADE, related_name="+")

    class Meta:
        ordering = ["id"]


class Category(models.Model):
    event = models.ForeignKey(Event, on_delete=models.PROTECT, related_name="+")
    title = models.CharField(max_length=80)
    title_key = models.CharField(max_length=160, editable=False)
    approved = models.BooleanField(default=False)

    class Meta:
        ordering = ["id"]
        constraints = [models.UniqueConstraint(fields=["event", "title_key"], name="one_category_per_event")]

    def save(self, *args, **kwargs):
        self.title_key = self.title.casefold()
        super().save(*args, **kwargs)


class Nomination(models.Model):
    """One person's single, final pick in a category. Each pick counts as one vote."""
    event = models.ForeignKey(Event, on_delete=models.PROTECT, related_name="+")
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="nominations")
    nominator = models.ForeignKey(Participant, on_delete=models.PROTECT, related_name="nominations_made")
    nominee = models.ForeignKey(Participant, on_delete=models.PROTECT, related_name="nominations_received")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["category", "nominator"], name="one_nomination_per_category"),
            models.CheckConstraint(condition=~models.Q(nominator=models.F("nominee")), name="no_self_nomination"),
        ]
