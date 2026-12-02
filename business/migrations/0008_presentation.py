from django.db import migrations, models

NEW = {"christmas": "sweater", "snow": "mail", "party": "machine", "love": "paper", "night": "poster"}


def rename(apps, names):
    Event = apps.get_model("business", "Event")
    for before, after in names.items():
        Event.objects.filter(theme=before).update(theme=after)


def forwards(apps, schema_editor):
    rename(apps, NEW)


def backwards(apps, schema_editor):
    rename(apps, {after: before for before, after in NEW.items()})


class Migration(migrations.Migration):

    dependencies = [
        ("business", "0007_currency_codes"),
    ]

    operations = [
        migrations.AlterField("event", "theme", models.CharField(max_length=12, default="paper", choices=[
            ("paper", "Papel de regalo"), ("poster", "Cartel chicha"), ("mail", "Correo secreto"), ("machine", "La máquina"), ("sweater", "Suéter navideño")])),
        migrations.AddField("event", "reveal", models.CharField(max_length=12, default="surprise", choices=[("surprise", "Con sorpresa"), ("direct", "Directo")])),
        migrations.AddField("event", "welcome", models.CharField(max_length=160, blank=True, default="", help_text="The organizer's own invitation; empty means the one of the design."), preserve_default=False),
        migrations.RunPython(forwards, backwards),
    ]
