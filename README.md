# Amigo secreto para negocios

Varios negocios en un solo sistema, con sus datos separados. Estado y plan: [docs/CONTINUAR.md](docs/CONTINUAR.md).

## Probarlo con clics

```sh
scripts/probar.sh
```

Abre <http://127.0.0.1:8010>. Se apaga con Ctrl+C; la base de datos se apaga con `scripts/db.sh stop`.

Para no inscribir a muchas personas a mano, con el negocio ya registrado y en **otra** terminal:

```sh
.venv/bin/python manage.py seed_demo correo@del-organizador.com
```

Agrega ocho personas inventadas (`DEMO-1` a `DEMO-8`, clave `482913`), aprobadas y con sus regalos. Para probar el plan Pro, agrega 25: escribe `25` al final del comando.

Está en español, inglés y portugués, con cinco diseños que se eligen en **Evento**.

El pago de prueba no cobra. Solo está activo en pruebas; en el sitio real hay que pedirlo con `DJANGO_TEST_PAYMENTS=1`.

## Comprobaciones

```sh
scripts/db.sh start
.venv/bin/python manage.py test --noinput
cd frontend && npm test && npm run test:e2e
```

Requiere Python 3.12, PostgreSQL 14, Node 22 y Chrome. `PG_BIN` indica otra ubicación de PostgreSQL. No ejecutes a la vez `manage.py test` y `npm run test:e2e`: usan la misma base temporal.
