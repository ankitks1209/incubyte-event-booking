# Project Context — Incubyte Event Ticket Booking System

## Status
- Assessment: TDD Kata: Event Ticket Booking System (four-page official PDF).
- Deadline: 13 December 2026, 22:00 IST; internal submission target 19:00 IST.
- M1 environment and backend foundation acceptance passed on 2026-12-13 IST. Development migrations passed on local PostgreSQL 18.7. The Neon test result is historical. The approved local-only transition passed the full local suite (11 tests and 10 subtests).
- M2 accounts and authentication passed acceptance on 2026-12-13 IST at `a068775`. M3 and M4 passed local acceptance. M5 passed at `bf88905`. M5.1 passed at `5b335a4`. M5.2 passed manual acceptance at `c751480`. The M6 local integration and quality audit is recorded below.
- Learning goal: Ankit wants to learn Django through hands-on implementation and be able to explain all engineering decisions. Do not substitute FastAPI or blindly generate code.

## Source of truth
The original assessment PDF takes precedence over these planning documents. Keep a local copy available to the agent; do not assume permission to publish the PDF. The pre-placement FAQ emphasizes clean code, SOLID, thoughtful decisions, and product mindset; deployment and CI/CD are advantages, not mandatory deliverables.

## Approved stack
Python; Django 5.2 LTS (planned baseline, verify compatible Python and pin exact versions); Django REST Framework; Django ORM and migrations; PostgreSQL; Django Auth + Simple JWT; pytest, pytest-django, DRF APIClient, pytest-cov; Ruff; drf-spectacular (secondary); React, Vite, HTML5, CSS3, Tailwind; Vitest, React Testing Library, ESLint; Git/GitHub; GitHub Actions. No deployment provider selected. Verify environment and dependency compatibility before installing. No required frontend visual design selected.

## Mandatory API scope
Exact paths without trailing slash (ID placeholder is not literal):

| Method | Path | Access |
|---|---|---|
| POST | /api/auth/register | Public |
| POST | /api/auth/login | Public |
| POST | /api/events | Admin |
| GET | /api/events | Authenticated |
| GET | /api/events/search | Authenticated |
| PUT | /api/events/:id | Admin |
| DELETE | /api/events/:id | Admin |
| POST | /api/events/:id/book | Authenticated |
| POST | /api/events/:id/add-seats | Admin |
| GET | /api/bookings/me | Authenticated |
| POST | /api/bookings/:id/cancel | Booking owner |

Events must have unique ID, unique event code, name, venue, category, start date/time, ticket price, and available seat count. Search by name, venue, category, date range and price range. List upcoming events. Reject duplicate event codes on create/update. Bookings require a positive whole ticket count, no overbooking or past events; rejection cannot change availability. Store user, event, quantity, total price at booking time, booking datetime and confirmed/cancelled status. Only the owner may cancel before the event starts; cancellation returns inventory exactly once. Add seats is admin-only.

Frontend: registration/login, upcoming events, search/filters, ticket quantity selection, disabled booking for sold-out/started events, My Bookings with eligible cancellation, admin create/update/delete/add-seats UI. Responsive, appealing and usable. Django Admin is not a replacement. Detailed frontend design intentionally deferred.

## Design and decision register
- Modular monolith: `config`, `accounts`, `events`, `bookings` Django apps/modules. Models enforce data integrity, serializers validate/represent data, views handle HTTP, permissions enforce access, services hold complex transactional rules. Avoid needless repositories over ORM.
- Custom `AbstractUser` from initial migration, unique email, email/password login, public registration cannot assign privilege. Retain username if useful; exact registration fields and username generation must be settled before account tests. Use `is_staff` for assessment admin permission; create admin via local management command, never hard-code credentials. Admin users may use normal customer capabilities too.
- Event model: id, event_code, name, venue, category, starts_at, ticket_price, available_seats, is_deleted, created_at, updated_at. Booking model: id, user FK, event FK, ticket_count, total_price, booked_at, status, cancelled_at. Preserve historical bookings and totals.
- Use Decimal/NUMERIC, INR demo currency, nonnegative prices and inventory, positive integral quantities, UTC aware times; event starts when now >= starts_at. DB uniqueness/check/FK constraints complement serializer validation.
- Normalize event codes by trim + uppercase. Search name/venue case-insensitively, combine filters with AND, inclusive date/price ranges; filter upcoming nondeleted events. Category nonempty. Validate range ordering.
- Seat changes via add-seats; do not overwrite availability in ordinary event update. Soft delete; reject deletion if confirmed bookings exist. Deleted events cannot be booked or listed; historical booking records remain. Preserve unique event codes even for deleted rows (proposed interpretation of global uniqueness).
- Use `transaction.atomic()` and `select_for_update()` for inventory-changing operations; event row before booking row when both are needed. Re-read state under locks and validate time after acquisition. Coordinate event update/deletion/add-seats with booking and cancellation. Roll back entire transaction on failure. Verify actual PostgreSQL concurrency with separate DB connections.
- Status conventions: create 201, read/update/cancel/add-seats 200, delete 204; invalid input 400, invalid/missing auth 401, forbidden 403, missing 404, business-state conflict 409. Clear errors, consistent response shape; choose exact contracts in feature-level plan before RED.
- JWT, Django password hashing, env-based secrets, explicit CORS allowlist, HTTPS for deployed app. Access tokens in memory initially; persistent login/refresh details deferred to frontend integration. Do not advertise security not tested.
- No payment gateway, QR codes, assigned seats, notifications, AI product features, microservices, Redis or Kubernetes. No scope expansion without approval.

## Open decisions / blockers
- Local Mac environment, Python/Node/PostgreSQL/Git availability and versions not verified; exact dependency pins, DB setup and test credentials pending.
- Before account RED: registration fields, email normalization and uniqueness behavior, username strategy, JWT claims and refresh contract.
- Before events RED: exact input/response fields, strict JSON quantity types, money precision, category matching, admin access to past events for management, policy for changing start time with confirmed bookings. These are not fully specified by assessment; document choices and tests.
- Frontend framework approved but UI/UX, branding, routes, session persistence and API integration design deferred; allocate time for all mandatory screens.
- Deployment provider unselected; optional deployment only after mandatory quality gates.
- AI conversation archive is NOT included in this handoff. User must preserve every original session or permitted share link; see prompts/README.md. Project context is not a substitute for original logs.
- Existing global agent skills were not supplied/read for this task; project-specific instructions are provided instead.

## Compliance / definition of done
Fresh repository first commit after assessment receipt. Genuine RED/GREEN/REFACTOR history, frequent descriptive commits, no history fabrication or squashing away TDD. All AI-assisted commits have actual tool co-author trailer(s); original AI histories included; README section titled `My AI Usage` (tools, specific usage, reflection); project/setup instructions for both components and screenshots; test report from real runs. All required APIs and frontend features work with persistent database, permissions and booking integrity tested. Public GitHub link or verified Git bundle. CI/CD and deployment are bonus. No secrets committed.

## Progress log
- 2026-12-11: assessment reviewed, Django selected over FastAPI for learning and relational application fit, proposed design approved for planning handoff, frontend details deferred. No implementation evidence yet.
- Update this log with actual commands/results, decisions, blockers, commits and next action after each milestone; never invent evidence.

## Environment update — 2026-12-11

This update supersedes earlier pending environment decisions.

- Local environment: macOS, Apple Silicon ARM64.
- Python 3.13.18 installed and verified.
- Python 3.14 remains the system default.
- Project-specific .venv created and activated.
- Git 2.54.0 verified.
- Node.js 24.18.0 and npm 11.16.0 verified.
- Homebrew available.
- Database provider: Neon PostgreSQL.
- Neon project: incubyte-event-booking.
- Region: AWS Asia Pacific, Singapore.
- Database name: neondb.
- Production, development and testing branches
  configured by the user.
- Development and testing use direct connections.
- Branch expiration settings corrected by user.
- Database driver: Psycopg 3.
- CI uses an isolated PostgreSQL service.
- Engineering context imported.
- Gitignore created and verified.
- VS Code workspace opened.
- Frontend detailed design remains deferred.
- Database connectivity and dependency compatibility
  still require verification.
- No application implementation started.

## M1 execution — accepted

- M1 approved with separate approval required for M2. Reviewed all four pages of the official assessment and confirmed the `tickets` and `seats` request field names for later milestones.
- Rechecked clean `main` at the start of execution and existing first commit `12941cb`. The managed shell cannot write Git objects or resolve `pypi.org`. Ankit installed all eight exact pins from `requirements.in` in the local Python 3.13.18 environment and recorded the RED commit. `pip check` reported no broken requirements. `requirements.txt` captures all 17 installed package versions. The wheel hashes and a clean Linux install remain unverified. Psycopg reported version 3.3.10 with the binary implementation.
- User model decision before migrations: `accounts.User` extends `AbstractUser` and removes `username`. `USERNAME_FIELD` points to email. The manager strips surrounding whitespace and lowercases the whole address on creation and lookup. The model canonicalizes on save, and PostgreSQL enforces a lowercase, nonempty value and a unique stored email once migrated. The Django model backend keeps password verification and the standard staff and superuser flags. Generated `accounts/migrations/0001_initial.py`; Django system check reported no issues, and migration dry-run reported `No changes detected`. An in-process Django request returned the expected 404 from the empty URL configuration. The migration has not been applied remotely.
- Local secret files are `.env.dev` and `.env.test`, both covered by `.gitignore`. The testing file passed local validation and the live preflight. The development file was prepared from its example and needs the direct development connection details. Testing uses the verified branch's `postgres` maintenance database and a dedicated `booking_test_runner` role. Each run gets a unique `test_event_booking_*` database to keep concurrent tests from targeting the same database.
- RED: `20a805d` (`test: specify isolated PostgreSQL targets [RED]`), co-authored by Codex. `PYTHONPATH=backend .venv/bin/python -B -m unittest discover -s backend/tests -p test_database_isolation.py` exited 1 before implementation (five cases and eleven subtest/test errors for the missing guard). GREEN after implementation: the same five cases passed in unittest. Pytest reported five passed and ten subtests passed. The development-settings override failed at the pytest fixture before any test database setup. GREEN: `7b7c154` (`feat: establish isolated PostgreSQL foundation [GREEN]`), co-authored by Codex. No refactor commit was needed.
- Offline Django and DRF smoke verified that a valid JWT returned 200 and bad-signature and expired JWTs returned 401. The user lookup was mocked in this check. Pytest collected ten tests. The five PostgreSQL-backed cases cover the email authentication and integrity rules and all three JWT outcomes with real user lookup. The live Neon run, development migration, and final commits still gate M1.
- 2026-12-12 IST: Neon skill security review accepted and closed. M1 uses the existing direct Psycopg connections and fail-closed Django test runner. The project-local Neon skill and its generated `skills-lock.json` are outside the GREEN commit. No Neon CLI, MCP, or account-wide authorization is needed for this milestone.
- Re-ran `pip check`, Ruff's `E4,E7,E9,F` checks, the five isolation unit tests, Django's system check, `makemigrations --check --dry-run`, and `git diff --check`. All passed. The next acceptance evidence is the testing role preflight, complete PostgreSQL-backed suite with disposable database cleanup, and the development migration after that gate. No live connection or migration has been executed from the managed shell.
- 2026-12-12 IST: Neon Console evidence on `testing` showed `booking_test_runner` with login and database creation enabled and no `neon_superuser` membership. Ankit's Mac Terminal preflight passed on Neon PostgreSQL 18.7 (`180007`). `.venv/bin/python -m pytest -vv -s` reported 10 passed and 10 subtests passed in 42.99s. Django created `test_event_booking_474b3e15523744b7`, applied `accounts`, `auth`, and `contenttypes` migrations there, then destroyed the disposable database. The PostgreSQL-backed identity, email constraint, and valid, invalid-signature, and expired JWT cases all passed. The development connection and migrations remain the final M1 runtime gate.
- Development preflight stopped before migration because the saved URL still pointed to the example endpoint. Local inspection confirmed that the separate development hostname matches the expected one and the Django keys are distinct. The focused retry requires pasting the unmodified direct `neondb` URL from Neon into `BOOKING_DEV_DB_URL`. If that attempt fails, propose local PostgreSQL for development and keep the verified Neon test setup.
- 2026-12-13 IST: The focused retry stopped at the direct-endpoint guard before connecting. The development hostname still matches the independently configured reference, but the saved development URL still contains the example hostname. No development migration ran. M1 remains open. The proposed fallback is local PostgreSQL for development only, with the live-verified Neon test setup retained.
- 2026-12-13 IST: Ankit approved the local PostgreSQL fallback. Added `config.settings.local_development` targeting a project-private Unix socket and the dedicated `incubyte_dev` database. The setup uses the existing Django key and no Neon development credentials. The Neon test settings and RED/GREEN commits are unchanged. Homebrew is present and PostgreSQL was absent at the initial check. Django's system check under the local settings, the five isolation unit tests, focused Ruff checks, and `git diff --check` passed. Local server startup and migration remain pending installation.
- Homebrew PostgreSQL 18.7 is installed. Project-local `initdb` in the managed shell failed during bootstrap because macOS denied `shmget` (`Operation not permitted`). PostgreSQL removed its incomplete data directory. No server or migration started. Run the two local development blocks in a regular Mac Terminal to verify the connection and migration. M1 remains open until those results are available.
- 2026-12-13 IST: Ankit's Mac Terminal showed the project-local PostgreSQL 18.7 server started and Django connected to `incubyte_dev`. Django system check reported no issues. Migrations for `contenttypes`, `auth`, and `accounts` applied successfully. The command chain reached `showmigrations accounts` after `migrate --check` and displayed `[X] 0001_initial`. The managed workspace confirmed the socket exists, but macOS denied its attempt to connect, so live migration evidence comes from the Mac Terminal. The live Neon result remains 10 tests and 10 subtests passed. The M1 acceptance gate is complete. The local setup and audit changes are uncommitted, and the original RED/GREEN commits are preserved. M2 has not started.


### Local-only transition before M2

- RED `f1bb8e3` demonstrated that the test settings still required a Neon URL. The new settings pin a separate local Unix socket and maintenance role. The same settings test passed in the managed shell.
- The test bootstrap verifies the server data directory and absence of the development database before provisioning the test role. The Django preflight checks the target and privileges before allocating a disposable database.
- The managed-shell live run stopped during PostgreSQL initialization because macOS denied shared memory allocation. Local suite results and the transition commit are pending the regular Mac Terminal run. No M2 endpoint has been implemented.

- 2026-12-13 IST: Ankit's Terminal run of `./scripts/test-local -vv -s` reported 11 passed, 10 subtests passed and one warning in 1.06s. Django created, migrated and destroyed `test_event_booking_b4035af91e384b5d`. The warning came from the settings test re-executing an already imported module via runpy. Local database verification passed. The transition GREEN commit follows RED `f1bb8e3`.

### M2 registration

- The local PostgreSQL transition was committed as GREEN `b0db1b9` after RED `f1bb8e3`, both with Codex co-authorship.
- Registration RED: the Django API client posted an empty JSON object to `/api/auth/register`. The required-fields test expected HTTP 400 and observed HTTP 404 (1 failed in 0.08s). No database was needed for this request. The same test file specifies the successful customer creation case, pending a live database run.
- Registration RED commit `0d50364` precedes the endpoint implementation. The previously failing required-fields test passed in 0.06s and Django system check found no issues. Full PostgreSQL regression evidence is pending the Mac Terminal run.
- The Mac Terminal regression run for registration GREEN `ae1ebb8` passed 13 tests and 10 subtests in 1.35s with the existing settings-reload warning.
- Next RED: `test_registration_validation_rejects_a_common_password` failed in 0.09s because the serializer accepted a common password. Added API cases for weak passwords, malformed email, duplicate normalized email, and attempted staff/superuser assignment. These new database-backed cases await the local suite.
- Validation RED commit `f976d64` precedes the serializer and password settings changes. The common-password and required-fields cases both passed (2 passed, 6 database-backed cases deselected in 0.19s); Django system check found no issues. The targeted duplicate-email run stopped in fixture setup when macOS denied access to the private test socket. The full regression result must come from the regular terminal.
- Registration safeguards GREEN `d8f2314` passed 19 tests and 10 subtests in 1.55s on local PostgreSQL, with the existing settings-reload warning.

### M2 login

- Login RED: posting empty JSON to `/api/auth/login` returned 404 instead of the expected 400 (1 failed in 0.09s). The same test file specifies case-insensitive email login, access and refresh token identity, and rejection of unknown users, incorrect passwords, and inactive accounts.
- Login RED `b0a5600` precedes the Simple JWT endpoint. Simple JWT uses Django’s existing email authentication and issues the access and refresh pair. Its login serializer preserves password whitespace to match registration. The offline regression passed 9 tests and 10 subtests, with 15 database-backed cases deselected and the existing settings-reload warning. Django system check passed. The local PostgreSQL run and GREEN commit are pending.
- Login GREEN `69d17b1` passed 24 tests and 10 subtests in 2.42s on local PostgreSQL, with the existing settings-reload warning.

### M2 authorization and administrator provisioning

- The RED run verified that Django does not yet expose `createadmin` (1 failed in 0.09s). The tests specify a staff-only account created with a privately entered, validated password and no superuser privileges. Existing accounts must never be promoted by this command. The same test file checks DRF's staff permission against JWT credentials using a test view, without introducing a public assessment route.
- Authorization RED commit `a66adf2` precedes the `createadmin` implementation. The command hides and validates passwords, writes a Django password hash, and uses the unique email to prevent concurrent duplicate creation or promotion. The offline regression passed 10 tests and 10 subtests with 22 database-backed cases deselected and the existing settings-reload warning. Django system check and command help passed. The local PostgreSQL run and final GREEN commit are pending.

### M2 acceptance

- The Mac Terminal run of `./scripts/test-local -q` passed 32 tests and 10 subtests in 3.05s on isolated local PostgreSQL. The one warning came from the existing settings test reloading its module. The test command completed before authorization GREEN `a068775` was created.
- Registration creates customers with normalized, unique emails and validated, hashed passwords. Tests verify field validation, duplicate rejection and rejection of attempted staff or superuser assignment.
- Login issues Simple JWT access and refresh tokens for active accounts. Tests verify token identity and reject incorrect passwords, unknown email addresses and inactive accounts.
- The `createadmin` command verifies the password and provisions staff. Database tests confirm that it rejects weak passwords, leaves existing accounts untouched and does not confer superuser privileges. Authenticated and staff-only test views verify customer and staff access and missing, invalid and expired JWT rejection.
- Verified four RED/GREEN pairs in Git, each with Codex co-authorship. M3 remains pending approval.

## M3 event management

M3 is approved. PostgreSQL remains local and isolated for testing.

### Event model contract

An event code is trimmed and uppercased before persistence. PostgreSQL enforces uniqueness across all rows, including soft-deleted events, and rejects blank or noncanonical codes. Names and venues are limited to 255 characters, categories and codes to 100. Ticket prices are nonnegative decimals with two fractional digits and at most twelve digits total. Inventory uses a nonnegative PostgreSQL integer. Start times use Django's timezone-aware datetime field. New events start active and carry creation and modification timestamps.

- Model RED observed in the managed shell: `test_event_model_is_registered` failed because Django has no installed app with label `events` (1 failed in 0.14s). The database cases specify canonical persistence, check constraints and uniqueness after soft deletion. They require the isolated local PostgreSQL run.
- Model RED commit `cb0c016` precedes the event app and initial migration. The previously failing registry test passed in the offline regression (11 tests and 10 subtests passed, 29 database cases deselected, one existing settings-reload warning). Django's system check passed. Migration generation succeeded, with the managed shell unable to query the local PostgreSQL migration history. Application of the migration and the seven model database cases await the isolated PostgreSQL run.
- Model GREEN `df21fa7` passed 40 tests and 10 subtests in 3.08s on isolated local PostgreSQL, with the existing settings-reload warning.

### Event creation contract

`POST /api/events` requires a staff JWT. Send `event_code`, `name`, `venue`, `category`, `starts_at`, `ticket_price`, and `available_seats`. Inventory must be a nonnegative JSON integer. Dates accept ISO 8601 and use UTC when no offset is supplied. Successful creation returns 201 with the ID and public event fields. Prices are serialized as two-decimal strings. Invalid fields and duplicate normalized codes return 400. Internal lifecycle fields are not public inputs. Missing authentication returns 401 and an authenticated customer receives 403.

- Creation RED observed: an unauthenticated POST to `/api/events` returned 404 instead of 401 (1 failed in 0.11s). The remaining creation tests use signed JWTs and isolated PostgreSQL to check staff access, strict inventory input, canonical persistence and duplicate rejection.


### Event listing, search and staff mutations

- `GET /api/events` returns upcoming active events in start-time and ID order. An event at its exact start time is excluded. Sold-out events remain visible. Customers and staff use the same discovery rules.
- `GET /api/events/search` accepts any combination of `name`, `venue`, `category`, `date_from`, `date_to`, `price_min`, and `price_max`. Name and venue use case-insensitive substring matching. Category uses case-insensitive exact matching. Dates are inclusive UTC calendar dates in `YYYY-MM-DD` form. Prices are inclusive nonnegative decimal bounds. Reversed or malformed ranges return 400.
- Staff `PUT /api/events/:id` requires all event metadata fields except `id` and `available_seats`. The response returns the public event including current inventory. Staff can manage past active events by ID, including rescheduling. Cancellation and new bookings use the event's current start time after acquiring its row lock.
- Staff `POST /api/events/:id/add-seats` accepts a positive JSON integer in `seats` and returns the public event with its updated inventory. Overflow of the PostgreSQL integer inventory returns 409.
- Staff `DELETE /api/events/:id` returns 204 and marks the event deleted. The original row and code remain reserved. Staff mutations return 404 for missing or already deleted events. Deletion returns 409 when confirmed bookings exist.

### M3 acceptance audit

All six event operations passed through their exact routes against isolated local PostgreSQL with signed JWTs. Tests cover anonymous requests, customer restrictions, successful staff mutations, filtering and time boundaries, strict integer inventory, duplicate code rollback, and preservation of both increments from concurrent add-seats requests on independent connections.

| Slice | RED | GREEN | Observed RED | Full suite after GREEN |
|---|---|---|---|---|
| Event model | `cb0c016` | `df21fa7` | Missing Django app, 1 failed | 40 passed |
| Create | `1e62895` | `c3c5b93` | Missing route, 8 failed, including 404 instead of 401 | 48 passed |
| List | `44279e0` | `60ea9f5` | Authenticated customer got 403 instead of a list, 1 failed | 50 passed |
| Search | `46df2fc` | `9e6ee0e` | Missing search route, 12 failed | 62 passed |
| Update | `80f5dad` | `c5a4f9c` | Missing detail route, 8 failed | 71 passed |
| Add seats | `78cd33c` | `e14bd65` | Missing add-seats route, 12 failed | 84 passed |
| Soft delete | `36e4195` | `86771a9` | Detail URL returned 405 for staff DELETE, 2 failed | 88 passed |
| OPTIONS regression | `b1e1784` | `a76cdfd` | PostgreSQL rejected a row lock outside a transaction, 1 failed | 89 passed |

Refactor `ba87139` shared the active event lookup for all staff mutations and passed 88 tests. The final implementation requests a row lock explicitly inside each atomic write handler, so DRF can fetch metadata in autocommit. Serializers validate external input, querysets implement discovery without loading all events into Python, and the PostgreSQL unique constraint remains the source of truth for duplicate codes across concurrent writes.

`./scripts/test-local -q` passed 89 tests and 10 subtests with the pre-existing settings-reload warning. Django system check, `makemigrations --check --dry-run` on the isolated local test server, focused Ruff `E4,E7,E9,F` checks, and `git diff --check` passed. Every M3 commit has a Codex co-author trailer. The approved correction to the OPTIONS RED commit message also regenerated its GREEN child ID. Both commit trees were verified unchanged.

M3 was approved at `a7b6cf1`. M4 work is on the local `m4-booking-engine` branch. The current Codex session is retained in the local session store. The complete original session archive in `prompts/` remains a submission gate.


## M4 booking and cancellation acceptance

`Booking` protects its user and event references and stores a positive ticket count, a nonnegative Decimal total, a booking timestamp, status, and cancellation timestamp. PostgreSQL checks that status and cancellation timestamp agree. Cancellation retains the row and its original total. The API treats an unowned booking like a missing booking and returns 404. Staff can change event metadata, including the start time. Eligibility uses that current start time under the event lock.

Every inventory operation takes the event row lock before checking mutable state. Cancellation reads only the immutable event ID from the owned booking before locking the event and then the booking. A second request waits until the first commits and rechecks inventory or cancellation status. An exception during either write rolls back the whole operation. Staff deletion checks for confirmed bookings while holding the event lock, and add-seats counts confirmed tickets to keep enough room to restore them.

| Slice | RED | GREEN | Observed RED | Suite after GREEN |
| --- | --- | --- | --- | --- |
| Booking model | `3544255` | `6dd809b` | App missing, 1 failed | 97 passed |
| Booking | `712d73a` | `adc0b36` | Missing booking route, 20 failed | 118 passed |
| Own history | `e4ed093` | `1cd1b5c` | Missing history route, 2 failed | 120 passed |
| Cancellation | `fbdd746` | `4f334d1` | Missing cancellation route, 5 failed | 126 passed |
| Deletion guard | `9f475de` | `1a89a8b` | Staff deletion wrongly returned 204, including in the booking-first race, 2 failed | 133 passed |
| Cancellation capacity | `64e496e` | `7a91748` | Increment wrongly returned 200 at maximum total capacity, 1 failed | 134 passed |

Refactor `ce02559` shared the exact-start predicate between booking and cancellation. The full suite stayed green at 134 tests. The loopback HTTP smoke test in `0edd36d` verified the route and token flow through a Django test server. All tested database writes occurred in the disposable test database. Each M4 commit has a Codex co-author trailer.

### Backend checkpoint

- All 11 assessed API operations exercised against PostgreSQL. Independent connections were queued using PostgreSQL's `pg_blocking_pids` to confirm that each contender reached the event lock. Tests verified last-seat allocation, simultaneous cancellation, both orders of booking vs. deletion, booking after a seat increment, and a waiting request reaching the start-time boundary. Forced write failures verified both booking and cancellation rollback.
- `./scripts/test-local -q` and the coverage run passed 135 tests and 10 subtests with the existing settings-reload warning. Coverage for `accounts`, `bookings`, `events`, and `config` was 88% overall. Booking models, serializers, and views reached 100% line coverage.
- Django system check reported no issues. `makemigrations --check --dry-run` on local test PostgreSQL reported no changes. Focused Ruff `E4,E7,E9,F`, booking module formatting, and `git diff --check` passed. The backend-wide Ruff format check flagged the same 18 files as `a7b6cf1`. An OpenAPI generator is not configured.
- README records the request and response shapes, error conventions, and test report. JWT login provides access and refresh tokens. The backend authorizes staff using the current account record. A frontend-facing role indicator and refresh flow remain integration decisions for M5.
- M4 is accepted locally. The next approval gate is M5 frontend implementation.


## M5 Evently frontend acceptance

M5 started at the exact M4 checkout `f4e6a77` on the new local `m5-evently-frontend` branch. Both `main` at `a7b6cf1` and M4 are ancestors. The branch supports fast-forward integration. Every assisted commit carries the Codex co-author trailer.

| Slice | RED | GREEN | Verified |
| --- | --- | --- | --- |
| Identity and JWT refresh | `1e4f833` | `9865a9e` | Seven cases saw missing-route 404s before identity, live role, active refresh, and expiry checks passed. |
| Bounded in-memory session refresh | `4d5a4fe` | `d3961d7` | Three cases exposed missing coordination. Five session tests passed after shared refresh and one bounded retry. |
| Customer and staff workflows | `11e42c8` | `2543ae5` | Four UI cases failed on absent controls before the complete React app was implemented. |
| Booking accessibility | `7e75f20` | `4448090` | Two UI cases failed on booking link names. Visible labels, review focus, and restoration of applied homepage filters were verified after the fix. |

- The browser uses the Django API via Vite's local `/api` proxy. `GET /api/auth/me` exposes the current account role. Simple JWT refresh issues a replacement access token. Authentication failures can refresh and replay once. Network or server failures after booking or cancellation require checking history. Django remains the authorization boundary.
- `./scripts/test-local -q` passed 142 tests and 10 subtests with the existing settings warning. Focused backend Ruff checks, frontend `npm test` (9 tests), `npm run build`, and `git diff --check` passed.
- A Chrome integration test against Vite preview, Django, and isolated PostgreSQL passed. It exercised registration, expired-token refresh, all search inputs, filter restoration, booking and cancellation, customer denial at the staff route, and staff create/edit/add-seats/delete. It checked the final booking state and inventory in PostgreSQL.
- Independent Impeccable design and detector reviews used Chrome captures. The initial design review scored 27/40. Findings addressed in the acceptance pass include losing applied filters on return, booking link names, hover resembling selection, hidden availability counts, and uneven action baselines. The final detector scan of `frontend/src` returned no findings. Axe found no WCAG 2.1 A/AA violations in six captured views after the fix, and 390, 768 and 1440 px homepage captures had no horizontal overflow. Browser evidence came from headless Chrome. The Impeccable live overlay was not used.
- Remaining limitations include session reset on a full reload, staff listings limited to upcoming events by the current API, and no cross-origin or deployed setup. Search uses UTC dates and displays the venue event time in the visitor's local timezone. The complete original AI session archive remains a submission requirement.

M5 stops at local acceptance. M6 is the next approval gate.


## M5.1 routing checkpoint

M5.1 is on `m5-1-evently-brand`, branched from approved M5 commit `bf88905`. RED `aafc88d` reproduced three routing failures. GREEN `e52c897` made `/` public, moved protected discovery to `/discover`, and retained destination paths, query strings, and fragments through authentication. A booking destination passes through both registration and sign-in.

`npm --prefix frontend test` passed 13 tests, including the existing nine. The Vite production build succeeded. `./scripts/test-local -q` passed 142 tests and 10 subtests with the existing settings-reload warning. The public root at that checkpoint was a routing scaffold.


### M5.1 visual acceptance

- The supplied `evently-reference/` source governed the React port. RED `79405b8` reproduced four failures for the missing landing and account controls. GREEN `890f0ff` implements the original SVG artwork, approved type and palette, editorial photography, dark footer, and split-screen login and registration. No backend code or dependency changes were needed.
- Headless Chrome compared the app against the standalone source at 390, 768, and 1440 px with the same local fonts and photographs. All five SVG element trees matched. The largest measured difference across the header, headline, hero, gallery, editorial section, and footer bounds was 4 CSS px.
- Chrome verified all five staggered delays, 850 ms entrance, 450 ms hover, reversion to the resting fan, and disabled motion under the reduced-motion setting. Impeccable's focused detector returned no findings. Axe reported zero violations in nine landing, login and registration states. The local Chrome suite also reran the accepted M5 flows through Django and PostgreSQL and passed.
- The final frontend suite passed 16 tests, the production build succeeded, and the backend passed 142 tests plus 10 subtests with its existing settings-reload warning. The M5 checkpoint remains a Git ancestor. The [README](README.md) links the captured desktop and mobile screenshots.

M5.1 is complete locally. M6 has not started.


### Final M5.1 visual and usability refinement

- Checkpoint `ddb7969` remains a direct ancestor. RED `325bc7e` reproduced three failures for absent shortcut links and category redirects. GREEN `a763091` added the ticket, text, and photo links and replaced the auth photographs with the approved green ticket and rust typography panels. Shared auth and backend behavior are preserved.
- The API uses case-insensitive exact matching for `category`. A read-only query found no active category values in local development. The live browser run seeded Culture, Sports, Music, Technology, and Comedy into disposable PostgreSQL and verified the corresponding filters. It also verified category preservation through registration, sign-in, and keyboard navigation, and reran the customer and staff workflows.
- The production build succeeded. The frontend passed 19 tests and the backend passed 142 tests plus 10 subtests with its existing settings warning. Impeccable reported no findings. Chrome rendered the landing and both account screens at 390, 768, and 1440 px. Axe reported no violations across the nine tested views after the ticket links adopted names derived from their SVG labels. Chrome verified touch navigation, reduced motion, exact SVG geometry, and the existing entrance and hover timing.
- The refreshed screenshots are linked from the README. No backend, migration, dependency, or landing-image files changed. M6 awaits approval.


## M5.2 product experience acceptance

- `5b335a4` remains an ancestor. The landing composition, ticket animation and approved auth art are preserved. Organizer navigation is the new public entry. Discovery, details, booking receipts, history views, and the organizer workspace consume the existing API.
- Demo catalogue RED `9a75974` reproduced three missing-command failures. GREEN `b757ade` passed development-settings, database-target, and isolated PostgreSQL repeatability tests. The guarded command created 15 fictional events for the `2026-12-20` batch on verified local development PostgreSQL. The same batch then created 0 and skipped 15. It created no accounts.
- Product journeys RED `0e69910` reproduced five UI failures. GREEN `b0d9a31` delivered sold-out details, upcoming/past/cancelled history and staff-only organizer entry. Refactor `f2eaf9e` retired unused banner and booking styles. The 19 accepted frontend cases remain covered and the suite now has 24 passing tests.
- `./scripts/test-local -q` passed 145 tests and 10 subtests, with the existing settings warning. Frontend tests, production build, focused Ruff lint and whitespace checks passed. Impeccable reported no findings on the frontend source.
- Chrome used Vite and real Django with disposable PostgreSQL. It verified registration, sold-out details, return to the Music filter, selection, server-confirmed ₹1,500.00 total, cancellation and seat restoration, customer denial, and organizer creation, editing, inventory increase and deletion. Five application screens were reviewed at 390, 768 and 1440 px. Axe reported zero violations across those 15 tested views. [README](README.md)
- The organizer workspace uses the upcoming-event API, and booking details use the current event list. No new endpoints, migrations, dependencies, payment, or tenancy were introduced.

Stop here for manual product acceptance before M6.

### Discovery filter refinement

- Checkpoint `95f6b6e` is preserved. RED `564fc02` reproduced two missing toolbar interactions. GREEN `b3bea8f` added date and price popovers with URL-backed applied values, range validation, clear actions, and Escape focus restoration. Date presets send inclusive UTC date bounds through the existing search API.
- `npm test` passed 26 frontend tests, `npm run build` passed, and `./scripts/test-local -q` passed 145 backend tests and 10 subtests with the existing settings warning. Chrome verified applying and clearing filters against Django and isolated PostgreSQL at 390, 768 and 1440 px. Axe reported zero violations across 21 tested views, including both popovers at each width. The populated discovery screenshots were refreshed. [README](README.md)

## M6 integration and quality audit — 2026-12-13 IST

- Matched the accepted implementation against the original assessment and audited `c751480`. All 11 mandatory API methods and customer and staff flows are covered by the automated suites and browser walkthrough. The full backend suite passed 145 tests and 10 subtests, including independent-connection PostgreSQL races, rejected privilege changes, ownership checks, invalid input and rollback. The existing settings-reload warning remains.
- A clean local clone on macOS ARM64 installed the 17 pinned Python packages and npm lockfile. A fresh PostgreSQL 18.7 database applied all migrations and passed Django system and migration checks. The clean clone passed all 145 backend tests and 10 subtests, all 26 frontend tests and the production build. Dependency consistency and focused Ruff lint passed. Ruff format reported 20 existing unformatted files. Linux setup remains unverified.
- With pytest-cov branch measurement enabled, total coverage was 83%. Models, serializers and views in the three business apps covered 312/322 statements and 30/36 branches. Chrome exercised registration, discovery filters, booking and cancellation, access denial, and all organizer mutations against Django and disposable PostgreSQL. Axe reported zero violations across 21 states at 390, 768 and 1440 px. [Test report and screenshots](README.md#m6-integration-audit)
- Reviewed 75 commits reachable from local branches at the accepted checkpoint. All had an AI co-author trailer, including 30 RED, 30 GREEN and 3 REFACTOR commits. A focused token and credential-pattern scan of 301 historical text blobs found only environment examples, a database isolation fixture and a generated-key test command. Sensitive local paths and dependency caches were ignored. No history rewrite or branch integration was needed for this audit.
- Django's deployment checks on local settings reported five warnings: debug mode, HTTPS redirection, HSTS, secure CSRF cookies and frame protection. The tested target is local. Production setup belongs to the optional deployment milestone. The complete original AI archive and the final repository or bundle handoff remain M8 submission gates.

## M7 CI and repository readiness — 2026-12-13 IST

- The M6 audit at `be70c02` is accepted and preserved alongside `c751480`. The requested sign-in follow-up ends at `7e54803`. Initial unified sign-in RED `b9eb156` and GREEN `d79371d` are retained. The final two-choice RED `55dc62d` reproduced one extra-choice failure and three identity shape failures. GREEN `7e54803` retained only Customer and Event Organizer and restored the original identity contract. Organizer sign-in uses the current `is_staff` flag, Django maintains staff-only event permissions, and customer sign-in preserves the intended destination.
- Final verification passed 146 backend tests and 10 subtests on PostgreSQL 18.7, plus 29 frontend tests and the production build. Chrome verified customer sign-in, organizer rejection, authorized organizer entry and keyboard selection. Axe reported zero violations across 27 states at 390, 768 and 1440 px. [README evidence](README.md#m7-verification-and-role-sign-in-follow-up)
- The Ubuntu 24.04 workflow uses pinned application dependencies, Python 3.13, Node 24 and a job-scoped PostgreSQL 18 service. A mounted Unix socket reuses the test guard. Actions lint passed and the backend workflow steps passed on macOS with an equivalent socket and restricted test role. The Linux x64 wheels and npm packages resolved, but the hosted Linux workflow remains unrun. The focused Ruff lint is the existing gate. The broader formatting warning from M6 remains.
- The README development setup was verified in a disposable database. `seed_demo_events` created 15 records and skipped all 15 on repeat. `createadmin` accepted a private password and produced an authenticated staff account. A release would still need production settings, HTTPS and API routing. No remote, deployment or public repository was created.
- The tracked-file audit found environment examples and screenshot evidence. Local credentials, PostgreSQL files, build output, dependency caches, reference material and agent configuration are outside the tracked tree. The main branch at `a7b6cf1` is an ancestor of the M7 branch. A disposable clone rehearsed `git merge --ff-only`; the working branch and `main` were left in place.
- M8 still needs the original ChatGPT planning conversation, every assessment Codex session, and any other original assessment AI conversations. Five Codex logs were located by checkout metadata and kept intact. Reconcile them with any sessions started elsewhere, export or copy original records, apply only the allowed redactions, and verify the final local bundle or authorized submission repository. [Archive checklist](prompts/README.md)

## Organizer workspace correction — 2026-12-13 IST

- Preserved `1ebae4f`. RED `393b745` reproduced four failures for shared navigation, deep linking, blocked customer access, and event controls. GREEN `7dc1277` separated the route-based workspaces and added a responsive organizer table. Organizer mode continues to require the existing `is_staff` flag. The two login options, public registration, and backend permission checks retain their existing behavior.
- `npm --prefix frontend test` passed 32 tests. `npm --prefix frontend run build` passed. `./scripts/test-local -q` passed 146 tests and 10 subtests with the existing settings warning. Chrome exercised customer and organizer sign-in, mode switches and browser history, guarded URLs, booking and cancellation, and organizer create, edit, add seats and delete against Django and isolated PostgreSQL.
- Impeccable source scanning and rendered review covered workspace hierarchy, focus, responsive action visibility and API-backed counts. The source scan reported zero findings. Chrome showed no page overflow and axe reported zero violations across 30 tested states at 390, 768 and 1440 px. [Screenshots and verification](README.md#organizer-workspace-verification)

## M8 preparation — 2026-12-13 IST

- Fast-forwarded local `main` from `a7b6cf1` to the approved `a4c1ea2` with all accepted commits intact. The 84 accepted commits include 33 RED, 33 GREEN, and three REFACTOR commits. All 84 carry a recognized AI co-author trailer. Of those, 54 use the assessment's requested two-empty-line separator. The other historical commit messages remain intact as required by the history freeze.
- Verified the assessment against the local PDF, checked tracked documentation targets, and reused the accepted PostgreSQL, frontend, build and accessibility results. The project has one root commit dated 11 December 2026. No application or design files changed during M8 preparation.
- Collected six locally saved Codex sessions in their original JSONL format. The review copies only redact permitted personal identifiers and local paths. The original ChatGPT planning/handoff export and any remaining assessment conversations are pending. The supplied PDF shows `[upload link]` as a placeholder and contains no upload URL.
- A submission work copy excludes application-private Git refs, ignored environments, PostgreSQL data, dependency caches, the assessment PDF and untracked tooling. The bundle uses all project branch refs from that work copy. Local Git author metadata remains part of the preserved history.

### ChatGPT share verification

- Both supplied Work links rendered assessment implementation and M3 handoff material in a signed-out browser. A focused credential scan covered visible transcript text. Shared attachment placeholders could be seen, but original attachments were unavailable for inspection. The planning share returned “Details could not be loaded” on the original load and after refresh. A replacement share or original export is required before marking the archive complete. [Archive manifest](prompts/README.md#chatgpt-evidence-manifest)
- Reviewed the supplied planning PDF. The document renders 46 pages, the footer ends at 46/47, and rendered pages 3 and 4 show several assistant headings without their replies. The original thread referenced by the PDF requires sign-in. The PDF was excluded from the submission archive because it leaves out conversation content and contains local paths and personal device identifiers. The source file remains untouched.
