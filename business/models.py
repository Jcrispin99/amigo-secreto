"""Platform-wide tables: who pays and who organizes. People taking part live in the exchange app."""
from secrets import token_urlsafe
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from .attempts import LimitedAttempts


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra):
        user = self.model(email=email, **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra):
        return self.create_user(email, password, is_staff=True, is_superuser=True, **extra)

    def get_by_natural_key(self, email):
        return self.get(email=email.strip().lower())


class User(AbstractUser, LimitedAttempts):
    """An organizer account. is_staff is reserved for the owner of the platform."""
    username = None
    email = models.EmailField(unique=True)
    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []
    objects = UserManager()

    def save(self, *args, **kwargs):
        self.email = self.email.strip().lower()
        super().save(*args, **kwargs)


class Organization(models.Model):
    name = models.CharField(max_length=120)
    tax_id = models.CharField(max_length=11, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    members = models.ManyToManyField(User, through="Membership", related_name="organizations")


class Membership(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "organization"], name="one_membership_per_organization")]


# The browser knows the name of each one in every language.
CURRENCIES = ["PEN", "USD", "EUR", "ARS", "BOB", "BRL", "CAD", "CLP", "COP", "CRC", "DOP", "GBP", "GTQ", "HNL", "MXN", "NIO", "PYG", "UYU"]
CURRENCY_CHOICES = [(code, code) for code in CURRENCIES]


THEMES = [("paper", "Papel de regalo"), ("poster", "Cartel chicha"), ("mail", "Correo secreto"), ("machine", "La máquina"), ("sweater", "Suéter navideño")]
REVEALS = [("surprise", "Con sorpresa"), ("direct", "Directo")]


def new_invite_code():
    return token_urlsafe(16)


class Event(models.Model):
    """One celebration of one business. It is the unit that is paid and the unit that is kept apart."""
    organization = models.ForeignKey(Organization, on_delete=models.PROTECT, related_name="events")
    name = models.CharField(max_length=100)
    invite_code = models.CharField(max_length=40, unique=True, default=new_invite_code, editable=False)
    exchange_date = models.DateField(null=True, blank=True)
    budget = models.DecimalField(max_digits=8, decimal_places=2, default=50)
    currency = models.CharField(max_length=3, default="PEN", choices=CURRENCY_CHOICES)
    theme = models.CharField(max_length=12, default="paper", choices=THEMES)
    reveal = models.CharField(max_length=12, default="surprise", choices=REVEALS)
    welcome = models.CharField(max_length=160, blank=True, help_text="The organizer's own invitation; empty means the one of the design.")
    registration = models.CharField(max_length=12, default="open", choices=[("open", "Abierta"), ("closed", "Cerrada")])
    awards = models.CharField(max_length=12, default="nominations", choices=[("nominations", "Nominaciones"), ("published", "Resultados")])
    created_at = models.DateTimeField(auto_now_add=True)


def new_reference():
    return token_urlsafe(16)


class Order(models.Model):
    """A payment for one event. It never changes price: a different price is a new order."""
    event = models.ForeignKey(Event, on_delete=models.PROTECT, related_name="orders")
    reference = models.CharField(max_length=40, unique=True, default=new_reference, editable=False)
    people = models.PositiveIntegerField()
    amount = models.DecimalField(max_digits=8, decimal_places=2)
    currency = models.CharField(max_length=3, default="PEN", choices=CURRENCY_CHOICES)
    method = models.CharField(max_length=12, choices=[("test", "Pago de prueba")])
    status = models.CharField(max_length=10, default="pending", choices=[
        ("pending", "Pendiente"), ("paid", "Pagado"), ("rejected", "Rechazado"), ("cancelled", "Reemplazado")])
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["event"], condition=models.Q(status="pending"), name="one_pending_order_per_event"),
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="order_has_a_price"),
        ]
