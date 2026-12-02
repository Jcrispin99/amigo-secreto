from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from business.models import Event
from exchange.gifts import SLOTS
from exchange.models import Gift, Participant
from exchange.scope import event_scope

PIN = "482913"
PEOPLE = [("Ana", ["Libro de cuentos", "Taza", "Agenda"]), ("Luis", ["Audífonos", "Termo", "Ratón inalámbrico"]),
          ("Carla", ["Rompecabezas", "Acuarelas", "Libreta"]), ("Diego", ["Pelota", "Gorra", "Botella"]),
          ("Sofía", ["Vela", "Maceta", "Chocolates"]), ("Mateo", ["Juego de mesa", "Mochila", "Café"]),
          ("Rosa", ["Bufanda", "Plantas", "Té"]), ("Juan", ["Linterna", "Calcetines", "Novela"])]


class Command(BaseCommand):
    help = "Agrega personas inventadas, aprobadas y con sus tres regalos, al evento más nuevo de un organizador."

    def add_arguments(self, parser):
        parser.add_argument("email", help="Correo del organizador")
        parser.add_argument("people", nargs="?", type=int, default=len(PEOPLE), help="Cuántas personas; 8 si no se indica")

    def handle(self, email, people, **options):
        if not settings.DEBUG:
            raise CommandError("Este comando solo funciona en pruebas.")
        event = Event.objects.filter(organization__members__email=email.lower()).order_by("-pk").first()
        if event is None:
            raise CommandError("No hay un negocio con ese correo.")
        with event_scope(event):
            for index in range(people):
                group, position = divmod(index, len(PEOPLE))
                name, gifts = PEOPLE[position]
                self.add(event, f"DEMO-{index + 1}", name, f"Demo {group + 1}", gifts)

    def add(self, event, code, name, last_name, gifts):
        if Participant.objects.filter(code=code).exists():
            return
        participant = Participant(event=event, code=code, first_name=name, last_name=last_name, approved=True)
        participant.set_pin(PIN)
        Gift.objects.bulk_create([Gift(event=event, participant=participant, slot=slot, title=title, price=20 + slot)
                                  for slot, title in zip(range(1, SLOTS + 1), gifts, strict=True)])
        self.stdout.write(f"{code} · {name} {last_name} · clave {PIN}")
