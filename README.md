# Incubyte Event Ticket Booking System

Evently is an event discovery and ticket booking app. Its React frontend connects to a Django REST Framework API backed by PostgreSQL.

## Local setup

Use Python 3.13.18. Install the pinned versions into `.venv`.

```sh
python3.13 -m venv .venv
.venv/bin/python -m pip install --only-binary=:all: -r requirements.txt
.venv/bin/python -m pip check
```

The requirements pin package versions. M6 verified a clean macOS ARM64 install from these pins. Wheel hashes and a clean Linux install remain unverified.

### Run the PostgreSQL tests

From the project root on your Mac run `./scripts/test-local -vv -s`. The first run
initializes a separate PostgreSQL 18 cluster in the private, Git-ignored
`.local-postgres-test/` directory. Subsequent runs reuse that server. It listens
on a Unix socket on port 55433. Each run generates its own Django signing key
and creates and destroys a uniquely named test database. The runner checks the
data directory and refuses a cluster containing `incubyte_dev`. Tests need no
environment file or cloud credentials.

### Use local PostgreSQL for development

Development uses a dedicated PostgreSQL cluster in the ignored `.local-postgres/` directory. It has no TCP listener and uses a private Unix socket on port `55432`. Tests use their own local cluster. Local setup only needs `BOOKING_SECRET_KEY` in `.env.dev`. The example’s Neon placeholders can be left unused.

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

### Run Evently

With the development database running, load `.env.dev` in the same terminal that starts Django:

```sh
(
  set -a
  source ./.env.dev || exit 1
  set +a
  DJANGO_SETTINGS_MODULE=config.settings.local_development .venv/bin/python backend/manage.py runserver 127.0.0.1:8000
)
```

In a second terminal, from the repository root with Node 24:

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open the address Vite prints. The public entry is `/`; sign in to browse at `/discover`. A protected link keeps its original destination through sign-in or registration. Its `/api` proxy defaults to `http://127.0.0.1:8000`. Set `EVENTLY_API_TARGET` when starting Vite to override the backend address. Populate discovery with the local demo catalogue below or create events through a staff account. The organizer workspace lists upcoming events through the existing event-list contract.

### Accounts

Send JSON with `email` and `password` to the two authentication routes.

| Request | Success |
| --- | --- |
| `POST /api/auth/register` | `201` with the normalized `email` |
| `POST /api/auth/login` | `200` with `access` and `refresh` tokens |
| `GET /api/auth/me` | Authenticated. `200` with `email` and the current `is_staff` flag. |
| `POST /api/auth/refresh` with `{"refresh":"…"}` | `200` with a new `access` token. Invalid, expired, or inactive sessions return `401`. |

Registration rejects invalid fields and duplicate emails with `400`. Login returns `401` for incorrect credentials or inactive accounts. Send the access token in the `Authorization: Bearer <access>` header on protected requests. For staff-only views, DRF checks the authenticated user's `is_staff` flag. An otherwise valid customer token receives `403`. Missing, invalid and expired credentials receive `401`.

Sign-in offers Customer and Event Organizer. Customer is the default and opens `/discover` or restores the original protected destination. **Organize an event** preselects Event Organizer. The sign-in form checks the staff flag returned by Django before opening `/admin`, and Django enforces staff access on event mutations. Public registration creates a customer account.

On `/admin`, **Manage events** shows the upcoming catalogue and **Create event** opens the editor. Staff can use **Switch to customer view** and return via **Switch to Organizer** in the customer account controls. Direct organizer links require staff sign-in and keep the requested organizer view.

After the local development migrations, run `createadmin` from the repository root to provision an organizer. Substitute your operator’s email address and set a private password at the hidden prompts.

```sh
(
  set -a
  source ./.env.dev || exit 1
  set +a
  .venv/bin/python backend/manage.py createadmin operator@example.com --settings=config.settings.local_development
)
```

`createadmin` validates the password, provisions staff access, and rejects existing email addresses.

### Populate the local demo catalogue

After applying the local development migrations, choose a future start date in `YYYY-MM-DD` form. This macOS example creates a batch starting seven days from today:

```sh
(
  set -a
  source ./.env.dev || exit 1
  set +a
  start_date="$(date -v+7d +%F)"
  .venv/bin/python backend/manage.py seed_demo_events --settings=config.settings.local_development --start-date "$start_date"
)
```

The command creates 15 fictional upcoming events, three per category, with free, paid, low-stock, and sold-out entries. Repeat the same date to leave existing records and edits intact. The command checks the private local development socket and database before writing. It runs only when invoked explicitly and creates no accounts.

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

Invalid input returns `400` with field errors. Missing or deleted events and missing or unowned bookings return `404`. Started events, insufficient inventory, repeated cancellation, and other business-state conflicts return `409` with a `detail` or field error. Staff additions reserve enough capacity to restore every confirmed ticket. Staff access is enforced by the backend using the account's `is_staff` flag. The frontend discovers the current role through `/api/auth/me`. Tokens stay in memory, so a reload or sign-out ends the browser session. Concurrent access-token failures share one refresh, and each definitively rejected request is replayed at most once. After an ambiguous booking or cancellation failure the frontend sends the user to check My Bookings before retrying.

## Frontend verification

- `npm --prefix frontend test` passed 9 tests. `npm --prefix frontend run build` produced the Vite build.
- A headless Chrome run against Vite preview, Django, and disposable PostgreSQL exercised registration, login and expiring access-token refresh, combined search filters, filter restoration, booking, cancellation, staff route protection, and all four staff mutations.
- The homepage was reviewed at [390 px](docs/screenshots/evently-390.png), [768 px](docs/screenshots/evently-768.png), and [1440 px](docs/screenshots/evently-1440.png) with events seeded into the test database. The browser run verified keyboard focus and zero axe WCAG 2.1 AA violations in the six captured states. See [asset credits](frontend/ASSETS.md).

### M5.1 landing and account screens

The public root introduces Evently without fetching protected event data. Sign-in and registration lead to the original protected destination, or to `/discover` when opened directly. The five-ticket fan uses the supplied SVG artwork and CSS motion with a reduced-motion alternative. Its tickets, category labels, and editorial photographs link to filtered discovery. The category survives sign-in and registration. Login reuses the CULTURE and LIVE artwork on forest green, and registration uses a burnt-orange typography panel. [Photography and artwork credits](frontend/ASSETS.md)

| Screen | Mobile | Desktop |
| --- | --- | --- |
| Landing | [390 px](docs/screenshots/m51-landing-390.jpg) | [1440 px](docs/screenshots/m51-landing-1440.jpg) |
| Sign in | [390 px](docs/screenshots/m51-login-390.jpg) | [1440 px](docs/screenshots/m51-login-1440.jpg) |
| Registration | [390 px](docs/screenshots/m51-register-390.jpg) | [1440 px](docs/screenshots/m51-register-1440.jpg) |

Chrome also reviewed the [768 px landing](docs/screenshots/m51-landing-768.jpg), verified SVG geometry and reduced motion, and reran the end-to-end M5 workflow. The final M5.1 frontend suite passed 19 tests and the Vite production build. Axe reported no violations across nine tested landing and account views.

### M5.2 product experience

- [Discovery at 390 px](docs/screenshots/m52-discovery-390.jpg), [768 px](docs/screenshots/m52-discovery-768.jpg), and [1440 px](docs/screenshots/m52-discovery-1440.jpg)
- [Event details](docs/screenshots/m52-event-details-1440.jpg) · [Booking confirmation](docs/screenshots/m52-booking-confirmation-1440.jpg) · [My Bookings](docs/screenshots/m52-my-bookings-1440.jpg) · [Organizer workspace](docs/screenshots/m52-organizer-1440.jpg)

The final suite passed 26 frontend tests, the Vite build, and 145 backend tests plus 10 subtests. Chrome verified customer and organizer workflows and the discovery date and price toolbar against isolated PostgreSQL. The demo seed was also run against verified local development and its second run skipped all 15 records.

## Backend test report

### M6 integration audit

| Check | Result |
| --- | --- |
| `./scripts/test-local -q --cov=accounts --cov=bookings --cov=events --cov=config --cov-branch --cov-report=term-missing` | 145 tests and 10 subtests passed on PostgreSQL 18.7. Pytest reported one existing settings-reload warning. |
| Backend coverage | 83% overall with branch coverage enabled. Account, event and booking models, serializers and views covered 312/322 statements (96.9%) and 30/36 branches (83.3%). Booking models, serializers and views reached 100% on both measures. |
| `npm --prefix frontend test` and `npm --prefix frontend run build` | 26 tests passed and the production build succeeded on Node 24.18.0. |
| Clean macOS ARM64 checkout | Pinned Python wheels and the locked npm tree installed. Both suites and the build passed again. Django applied every migration to a fresh PostgreSQL 18.7 database. System check, migration consistency, `pip check`, and focused Ruff lint passed. |
| Chrome with real Django and isolated PostgreSQL | Customer registration, search, booking and cancellation, customer access denial, and organizer create, edit, add seats and delete passed. Axe reported zero violations across 21 tested states at 390, 768 and 1440 px. [Date filter screenshot](docs/screenshots/m6-discovery-date-filter-1440.jpg) |

The backend suite covers attempts to self-assign staff privileges, staff-only mutations with a customer token, another user’s cancellation, and invalid ticket quantities. Independent PostgreSQL connections verify the last-seat race, concurrent cancellation and inventory contention.

Django’s deploy check against local settings flagged debug mode, HTTPS redirect, HSTS, secure CSRF cookies and frame protection. Production settings and hosting remain pending. Local frontend requests rely on Vite’s `/api` proxy. A production host would need to route `/api` to Django on the same origin or explicitly configure cross-origin access. The repo-wide Ruff format check flagged 20 pre-existing files. The original AI session archive in [prompts/](prompts/) remains a submission requirement.

### M7 verification and role sign-in follow-up

- Two-role sign-in at `7e54803` passed 146 PostgreSQL backend tests and 10 subtests, 29 frontend tests, and the production build. Chrome verified both choices, rejection of customer credentials under Event Organizer, and keyboard selection. Axe reported zero violations across 27 states at 390, 768 and 1440 px. [Mobile sign-in](docs/screenshots/m7-unified-login-390.jpg) · [Desktop sign-in](docs/screenshots/m7-unified-login-1440.jpg)
- The [CI workflow](.github/workflows/ci.yml) targets Ubuntu 24.04 with Python 3.13, Node 24 and a job-scoped PostgreSQL 18 service. It runs Django and migration checks, focused Ruff lint, backend tests with coverage, frontend tests, and the build. The service only exposes a Unix socket to the job, and the test runner validates the maintenance role before creating a disposable database. The workflow uses no repository secrets or Neon configuration.
- `actionlint` passed. A clean macOS checkout reran the backend workflow commands with an equivalent PostgreSQL socket and role, plus `npm ci`, frontend tests and the build. All 17 pinned Python wheels resolved for Linux x64, and the npm lockfile installed for Linux x64/glibc with lifecycle scripts disabled on macOS. Native Linux execution and the first hosted Actions run remain unverified.
- In disposable local development, the documented seed created 15 events and an identical rerun skipped all 15. The interactive `createadmin` command accepted a private password, and the resulting staff account authenticated successfully.

### Organizer workspace verification

The workspace correction at `7dc1277` passed 32 frontend tests, the production build, and 146 backend tests plus 10 subtests. Chrome exercised both workspaces, browser history, role denial, and all event management actions against Django and isolated PostgreSQL. Axe reported zero violations across 30 tested states at 390, 768 and 1440 px. The focused Impeccable source scan reported zero findings, and the rendered review confirmed that row actions remain visible on phones. [Desktop workspace](docs/screenshots/organizer-workspace-1440.jpg) · [Mobile workspace](docs/screenshots/organizer-workspace-390.jpg)

### Earlier backend evidence

- The M5 regression, `./scripts/test-local -q`, passed 142 tests and 10 subtests on isolated PostgreSQL with one existing settings-reload warning.
- At the M4 checkpoint, `./scripts/test-local -q --cov=accounts --cov=bookings --cov=events --cov=config --cov-report=term-missing` reported 88% line coverage overall and 100% for booking models, serializers, and views.
- Real PostgreSQL race tests verified one last-seat winner, one seat restoration on concurrent cancellation, and serialized outcomes for deletion and inventory increments racing with booking. A loopback HTTP smoke test verified registration, login, event listing, booking, history, and cancellation.
- Django system and migration consistency checks, focused Ruff lint, and booking module formatting passed. The backend-wide format check reported the same 18 files as the M3 checkpoint. See [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for commit-level evidence.

## My AI Usage

ChatGPT helped interpret the assessment and plan the backend milestones. Codex helped implement the Django scaffold, model, test isolation checks, migration and smoke tests. The isolation suite was run against the missing behavior before implementation, and the observed failure was committed locally. This surfaced the test database assumptions early and separated the JWT compatibility check from PostgreSQL verification. The original session archive checklist is in `prompts/`.


During M3, Codex helped turn the event API requirements into PostgreSQL-backed test cases, implement each change after reproducing its failure, and check the resulting commit history. The acceptance audit exposed a DRF metadata lookup that requested a PostgreSQL row lock outside a transaction. A regression test reproduced the 500 response in autocommit before the fix moved lock acquisition into the write handlers.


During M4, Codex helped specify and implement booking and cancellation through RED/GREEN tests. It used separate PostgreSQL connections to verify which requests were blocked on the event lock and checked that failed writes rolled back both sides of the transaction. The capacity regression showed that a seat increment could exhaust the room needed for later cancellation, so confirmed tickets now count toward the limit.

During M5, Codex helped plan the search-first design, write failing API and UI tests, implement the session and interface flows, and verify them through Chrome against the real backend. The browser audit found a mismatch between booking link text and accessible names. The fix was covered by a frontend regression test and verified by an axe rerun.

During M5.1, Codex ported the supplied Evently source to React, added routing and password-control tests, and compared Chrome renders and ticket behavior against the reference.

During M5.2, Codex helped implement and test the guarded demo catalogue, customer and organizer journeys, and discovery filter toolbar, then verified them against PostgreSQL in Chrome.

During M6, Codex reran the suites, built the app from a clean checkout, and audited coverage and Git history. Separating coverage for business modules from configuration and tooling made the remaining test gaps easier to see.

During M7, Codex implemented and tested the unified sign-in and configured the workflow around the existing database isolation guard. Local workflow verification and Linux dependency resolution were recorded separately from a hosted CI run.

For the organizer correction, Codex added routing regression tests, separated the layout, and verified the rendered workspace with Impeccable and Chrome.

The failing test runs helped distinguish missing behavior from environment problems before implementation. PostgreSQL, the browser walkthroughs, and manual acceptance were used to verify the result. The [session archive](prompts/) tracks the original-format evidence and any records still awaiting export.
