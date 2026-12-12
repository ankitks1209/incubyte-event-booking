# Incubyte Event Ticket Booking System

This repository currently contains the Django and PostgreSQL foundation. The event booking API and React frontend are later milestones.

## Local setup

Use Python 3.13.18. Install the pinned versions into `.venv`.

```sh
python3.13 -m venv .venv
.venv/bin/python -m pip install --only-binary=:all: -r requirements.txt
.venv/bin/python -m pip check
```

The requirements pin all dependencies resolved on macOS ARM64. The wheel files are currently unpinned by hash. A clean Linux install is still pending.

### Run the PostgreSQL tests

From the project root on your Mac run `./scripts/test-local -vv -s`. The first run
initializes a separate PostgreSQL 18 cluster in the private, Git-ignored
`.local-postgres-test/` directory. Subsequent runs reuse that server. It listens
on a Unix socket on port 55433. Each run generates its own Django signing key
and creates and destroys a uniquely named test database. The runner checks the
data directory and refuses a cluster containing `incubyte_dev`. Tests need no
environment file or cloud credentials.

### Use local PostgreSQL for development

Development uses a dedicated PostgreSQL cluster in the ignored `.local-postgres/` directory. It has no TCP listener and uses a private Unix socket on port number `55432`. Tests use their own local cluster. Keep `BOOKING_SECRET_KEY` from `.env.dev`; local development does not use its Neon connection settings.

For a fresh setup, copy `.env.dev.example` to an ignored `.env.dev` if missing and set a private `BOOKING_SECRET_KEY`. Install `postgresql@18` with Homebrew if it is missing. Then run from the project root on your Mac:

```sh
(
  set -e
  pg_bin="$(brew --prefix postgresql@18)/bin"
  [ -x "$pg_bin/pg_ctl" ]
  pg_dir="$PWD/.local-postgres"
  umask 077
  mkdir -p "$pg_dir"
  chmod 700 "$pg_dir"
  if [ ! -f "$pg_dir/data/PG_VERSION" ]; then
    "$pg_bin/initdb" -D "$pg_dir/data" --auth-local=trust --auth-host=reject
  fi
  if ! "$pg_bin/pg_ctl" -D "$pg_dir/data" status >/dev/null; then
    "$pg_bin/pg_ctl" -D "$pg_dir/data" -l "$pg_dir/server.log" \
      -o "-h '' -k '$pg_dir' -p 55432" -w -t 15 start
  fi
  database_exists="$("$pg_bin/psql" -X -h "$pg_dir" -p 55432 -d postgres -Atc \
      "SELECT 1 FROM pg_database WHERE datname = 'incubyte_dev'")"
  if [ -z "$database_exists" ]; then
    "$pg_bin/createdb" -h "$pg_dir" -p 55432 incubyte_dev
  fi
)
```

```sh
(
  set -a
  source ./.env.dev || exit 1
  set +a
  export DJANGO_SETTINGS_MODULE=config.settings.local_development
  .venv/bin/python backend/manage.py shell -c 'from django.db import connection; c=connection.cursor(); c.execute("SELECT current_database(), current_setting(%s)", ["server_version"]); print("Development connection:", c.fetchone()); c.close()' &&
  .venv/bin/python backend/manage.py check &&
  .venv/bin/python backend/manage.py migrate &&
  .venv/bin/python backend/manage.py migrate --check &&
  .venv/bin/python backend/manage.py showmigrations accounts
)
```

Use `config.settings.local_development` for `runserver`. The foundation has an empty URL configuration. An HTTP 404 at `/` is expected at this milestone.

## My AI Usage

ChatGPT helped interpret the assessment and plan the backend milestones. Codex helped implement the Django scaffold, model, test isolation checks, migration and smoke tests. The isolation suite was run against the missing behavior before implementation, and the observed failure was committed locally. This surfaced the test database assumptions early and separated the JWT compatibility check from PostgreSQL verification. The original session archive checklist is in `prompts/`.
