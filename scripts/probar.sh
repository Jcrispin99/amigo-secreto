#!/bin/sh
# Start everything to try it by clicking: database, page and server. Ctrl+C stops the server.
set -e
cd "$(dirname "$0")/.."
PORT=${PORT:-8010}
scripts/db.sh start
[ -d .venv ] || { python3 -m venv .venv; .venv/bin/python -m pip install -q -r requirements.txt; }
[ -d frontend/node_modules ] || (cd frontend && npm install --no-audit --no-fund)
(cd frontend && npm run --silent build >/dev/null)
.venv/bin/python manage.py migrate --noinput -v0
echo "Abre http://127.0.0.1:$PORT  ·  Ctrl+C para apagar"
exec .venv/bin/python manage.py runserver "127.0.0.1:$PORT" --noreload
