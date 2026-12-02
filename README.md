# Amigo secreto para negocios

Varios negocios en un solo sistema, con sus datos separados. Estado y plan: [docs/CONTINUAR.md](docs/CONTINUAR.md).

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
scripts/db.sh start
.venv/bin/python manage.py migrate
.venv/bin/python manage.py test
scripts/db.sh stop
```

Requiere Python 3.12 o posterior y PostgreSQL 14. `PG_BIN` indica otra ubicación de sus programas.
