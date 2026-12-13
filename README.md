# Incubyte Event Ticket Booking System

The Django and PostgreSQL backend provides authentication, event discovery and administration, ticket booking, and cancellation. The React frontend is the next milestone.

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

Use `config.settings.local_development` for `runserver` after loading `.env.dev` as shown above.

### Accounts

Send JSON with `email` and `password` to the two authentication routes.

| Request | Success |
| --- | --- |
| `POST /api/auth/register` | `201` with the normalized `email` |
| `POST /api/auth/login` | `200` with `access` and `refresh` tokens |

Registration rejects invalid fields and duplicate emails with `400`. Login returns `401` for incorrect credentials or inactive accounts. Send the access token in the `Authorization: Bearer <access>` header on protected requests. For staff-only views, DRF checks the authenticated user's `is_staff` flag. An otherwise valid customer token receives `403`. Missing, invalid and expired credentials receive `401`.

After the local development migrations, create a staff account from the repository root. Enter and confirm the password at the hidden prompts.

```sh
(
  set -a
  source ./.env.dev || exit 1
  set +a
  .venv/bin/python backend/manage.py createadmin operator@example.com --settings=config.settings.local_development
)
```

The command uses Django's password validators, creates a staff account without superuser privileges, and rejects existing email addresses.

## Events and bookings API

Use the JWT access token for all requests below. Paths have no trailing slash.

| Request | Access and success |
| --- | --- |
| `GET /api/events` | Authenticated. `200` with upcoming active events in start-time order. |
| `GET /api/events/search` | Authenticated. `200` with matching upcoming active events. |
| `POST /api/events` | Staff. `201` with the created event. |
| `PUT /api/events/:id` | Staff. `200` with updated metadata and current inventory. |
| `POST /api/events/:id/add-seats` | Staff. Send `{"seats": 5}` for a `200` with updated inventory. |
| `DELETE /api/events/:id` | Staff. `204` after soft deletion or `409` if confirmed bookings exist. |
| `POST /api/events/:id/book` | Authenticated. Send `{"tickets": 2}` for a `201` with a confirmed booking. |
| `GET /api/bookings/me` | Authenticated. `200` with the caller's confirmed and cancelled bookings, newest first. |
| `POST /api/bookings/:id/cancel` | Owner. No body is needed. `200` with the cancelled booking and its original total. |

Create events with `event_code`, `name`, `venue`, `category`, `starts_at`, `ticket_price`, and `available_seats`. Send the full metadata on update and omit `available_seats`. Search supports `name`, `venue`, `category`, `date_from`, `date_to`, `price_min`, and `price_max`. Date filters are inclusive UTC dates in `YYYY-MM-DD` form. Event timestamps are ISO 8601 and money is serialized as two-decimal strings.

Booking responses contain `id`, `event` (with `id`, `event_code`, `name`, and `starts_at`), `ticket_count`, `total_price`, `booked_at`, `status`, and `cancelled_at`. The total is calculated from the event price when the booking is confirmed. Event metadata in the response reflects the current event. `cancelled_at` is null until cancellation. Use a positive JSON integer for `tickets`.

Invalid input returns `400` with field errors. Missing or deleted events and missing or unowned bookings return `404`. Started events, insufficient inventory, repeated cancellation, and other business-state conflicts return `409` with a `detail` or field error. Staff additions reserve enough capacity to restore every confirmed ticket. Staff access is enforced by the backend using the account's `is_staff` flag. Login currently returns only tokens, so frontend role display and token refresh are integration decisions.

## Backend test report

- `./scripts/test-local -q` passed 135 tests and 10 subtests on isolated PostgreSQL. The existing settings-reload warning appeared once.
- `./scripts/test-local -q --cov=accounts --cov=bookings --cov=events --cov=config --cov-report=term-missing` reported 88% line coverage overall and 100% for booking models, serializers, and views.
- Real PostgreSQL race tests verified one last-seat winner, one seat restoration on concurrent cancellation, and serialized outcomes for deletion and inventory increments racing with booking. A loopback HTTP smoke test verified registration, login, event listing, booking, history, and cancellation.
- Django system and migration consistency checks, focused Ruff lint, and booking module formatting passed. The backend-wide format check reported the same 18 files as the M3 checkpoint. See [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for commit-level evidence.

## My AI Usage

ChatGPT helped interpret the assessment and plan the backend milestones. Codex helped implement the Django scaffold, model, test isolation checks, migration and smoke tests. The isolation suite was run against the missing behavior before implementation, and the observed failure was committed locally. This surfaced the test database assumptions early and separated the JWT compatibility check from PostgreSQL verification. The original session archive checklist is in `prompts/`.


During M3, Codex helped turn the event API requirements into PostgreSQL-backed test cases, implement each change after reproducing its failure, and check the resulting commit history. The acceptance audit exposed a DRF metadata lookup that requested a PostgreSQL row lock outside a transaction. A regression test reproduced the 500 response in autocommit before the fix moved lock acquisition into the write handlers.


During M4, Codex helped specify and implement booking and cancellation through RED/GREEN tests. It used separate PostgreSQL connections to verify which requests were blocked on the event lock and checked that failed writes rolled back both sides of the transaction. The capacity regression showed that a seat increment could exhaust the room needed for later cancellation, so confirmed tickets now count toward the limit.
