from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("exchange", "0002_lock_rows_to_their_event")]
    operations = [
        migrations.AddField("participant", "pin", models.CharField(default="", editable=False, max_length=128), preserve_default=False),
        migrations.AddField("participant", "pin_temporary", models.BooleanField(default=False, editable=False)),
        migrations.AddField("participant", "failed_attempts", models.PositiveIntegerField(default=0, editable=False)),
        migrations.AddField("participant", "locked_until", models.DateTimeField(blank=True, editable=False, null=True)),
    ]
