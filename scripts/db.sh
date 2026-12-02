#!/bin/sh
# Project-local PostgreSQL in .pgdata, port 55432. Does not touch any system cluster.
# The app role is NOT a superuser on purpose: superusers ignore row level security.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
BIN=${PG_BIN:-/opt/homebrew/opt/postgresql@14/bin}
DATA="$ROOT/.pgdata"
case "$1" in
  start)
    if [ ! -d "$DATA" ]; then
      "$BIN/initdb" -D "$DATA" -U postgres --auth=trust --encoding=UTF8 --locale=C >/dev/null
      "$BIN/pg_ctl" -D "$DATA" -w -o "-p 55432 -c listen_addresses=127.0.0.1 -c unix_socket_directories=/tmp" -l "$DATA/server.log" start >/dev/null
      "$BIN/psql" -q -h 127.0.0.1 -p 55432 -U postgres -c "CREATE ROLE amigo LOGIN NOSUPERUSER NOBYPASSRLS CREATEDB" -c "CREATE DATABASE amigo OWNER amigo"
    else
      "$BIN/pg_ctl" -D "$DATA" status >/dev/null || "$BIN/pg_ctl" -D "$DATA" -w -o "-p 55432 -c listen_addresses=127.0.0.1 -c unix_socket_directories=/tmp" -l "$DATA/server.log" start >/dev/null
    fi
    echo "PostgreSQL listo en 127.0.0.1:55432";;
  stop) "$BIN/pg_ctl" -D "$DATA" -w stop;;
  *) echo "Uso: scripts/db.sh start|stop"; exit 2;;
esac
