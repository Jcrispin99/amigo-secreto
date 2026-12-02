from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("business", "0003_limit_attempts"), ("exchange", "0003_participant_pin")]
    operations = [
        migrations.RemoveConstraint("participant", "one_document_per_event"),
        migrations.RenameField("participant", "document", "code"),
        migrations.AlterField("participant", "code", models.CharField(max_length=30)),
        migrations.AddConstraint("participant", models.UniqueConstraint(fields=["event", "code"], name="one_code_per_event")),
    ]
