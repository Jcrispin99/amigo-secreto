from django.db import migrations

TABLES = ["participant", "gift", "assignment", "drawrule", "draftpair", "category", "nomination"]
LINKS = {
    "gift": {"participant_id": "participant"},
    "assignment": {"giver_id": "participant", "receiver_id": "participant"},
    "drawrule": {"giver_id": "participant", "receiver_id": "participant"},
    "draftpair": {"giver_id": "participant", "receiver_id": "participant"},
    "nomination": {"category_id": "category", "nominator_id": "participant", "nominee_id": "participant"},
}


def lock(table):
    """Show and accept only rows of the event opened with event_scope. FORCE also binds the table owner."""
    name = f"exchange_{table}"
    return migrations.RunSQL(
        f"""ALTER TABLE {name} ENABLE ROW LEVEL SECURITY;
            ALTER TABLE {name} FORCE ROW LEVEL SECURITY;
            CREATE POLICY event_isolation ON {name}
            USING (event_id = NULLIF(current_setting('app.event_id', true), '')::bigint);""",
        f"""DROP POLICY event_isolation ON {name};
            ALTER TABLE {name} NO FORCE ROW LEVEL SECURITY;
            ALTER TABLE {name} DISABLE ROW LEVEL SECURITY;""")


def pair_key(table):
    return migrations.RunSQL(f"ALTER TABLE exchange_{table} ADD CONSTRAINT {table}_event_id_key UNIQUE (event_id, id)",
                             f"ALTER TABLE exchange_{table} DROP CONSTRAINT {table}_event_id_key")


def same_event(table, column, target):
    """A foreign key on (event, id), so a row cannot point to another event's row."""
    name = f"{table}_{column}_same_event"
    return migrations.RunSQL(
        f"""ALTER TABLE exchange_{table} ADD CONSTRAINT {name} FOREIGN KEY (event_id, {column})
            REFERENCES exchange_{target} (event_id, id) DEFERRABLE INITIALLY DEFERRED""",
        f"ALTER TABLE exchange_{table} DROP CONSTRAINT {name}")


class Migration(migrations.Migration):
    dependencies = [("exchange", "0001_initial")]
    operations = [
        *(pair_key(table) for table in ("participant", "category")),
        *(same_event(table, column, target) for table, links in LINKS.items() for column, target in links.items()),
        *(lock(table) for table in TABLES),
    ]
