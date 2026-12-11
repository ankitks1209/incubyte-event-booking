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

### Configure the existing Neon project

1. Open the existing `incubyte-event-booking` project in the Neon Console. In **Branches → testing → Connect**, turn pooling off. Copy the hostname and the direct owner connection URL for `postgres`. Confirm the branch contains no copied production or development application data. Keep the owner URL in the clipboard only for the private prompt below.
2. Generate and save a strong role password in your password manager. Use URL-safe characters (`A–Z`, `a–z`, `0–9`, `-`, `_`) so it can be used in the test URL directly. From the project root on your Mac, run this once to create `booking_test_runner` on the verified testing endpoint. It prompts privately for both secrets, sends a SCRAM verifier in the role statement, and leaves an existing role unchanged.

```sh
PYTHONPATH=backend .venv/bin/python - <<'PY'
import os
import re
from getpass import getpass

import psycopg
from psycopg import sql

from config.database import _neon_database

host = getpass("Direct hostname from the Neon testing branch: ").strip()
owner_url = getpass("Direct testing owner URL for postgres: ")
role = "booking_test_runner"
try:
    config = _neon_database(
        {**os.environ, "TEST_SETUP_HOST": host, "TEST_SETUP_URL": owner_url},
        "TEST_SETUP",
    )
    if config["NAME"] != "postgres" or config["USER"] == role:
        raise SystemExit("Use the testing owner's URL for the postgres database.")
    with psycopg.connect(owner_url, connect_timeout=5) as conn:
        exists = conn.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", (role,)).fetchone()
        if exists:
            print("Role already exists. Use its existing password and run the role preflight below.")
        else:
            password = getpass("New testing-role password: ")
            if not re.fullmatch(r"[A-Za-z0-9_-]{24,}", password) or password != getpass("Repeat password: "):
                raise SystemExit("Use a matching URL-safe password of at least 24 characters.")
            verifier = conn.pgconn.encrypt_password(password.encode(), role.encode(), b"scram-sha-256")
            stmt = sql.SQL("CREATE ROLE {} LOGIN CREATEDB PASSWORD {}").format(
                sql.Identifier(role), sql.Literal(verifier.decode()),
            )
            conn.execute(stmt)
    if not exists:
        print("Created testing role with LOGIN and CREATEDB.")
except (psycopg.Error, ValueError) as exc:
    raise SystemExit(f"Setup stopped ({getattr(exc, 'sqlstate', None) or type(exc).__name__}).") from None
PY
```

3. Open **Branches → development → Connect** separately. Turn pooling off and select `neondb`. Copy the development hostname and direct URL from that branch. Create the two local env files from the existing examples. These commands skip any file that already exists.

```sh
(
  umask 077
  for target in .env.dev .env.test; do
    if [ ! -e "$target" ]; then cp "$target.example" "$target"; fi
  done
)
git check-ignore .env.dev .env.test
open -a 'Visual Studio Code' .env.dev .env.test
```

| File | Values to enter locally |
| --- | --- |
| `.env.dev` | `BOOKING_DEV_DB_HOST` is the direct development hostname. `BOOKING_DEV_DB_URL` is the direct development URL for `neondb`. |
| `.env.test` | `BOOKING_TEST_DB_HOST` is the direct testing hostname. In the example URL, replace the hostname and password while keeping the `booking_test_runner` user, `/postgres`, and both required connection options. Add `BOOKING_DEV_DB_HOST` with only the development hostname so the test settings explicitly reject it. |

Set a different `BOOKING_SECRET_KEY` in each file. Generate the keys locally with `.venv/bin/python -c 'import secrets; print(secrets.token_urlsafe(48))'`. Keep the URLs and keys in the ignored files.

### Run the database acceptance checks

Run each block from the repository root in your Mac terminal. The subshell limits where that environment is loaded.

```sh
(
  set -a
  source ./.env.test || exit 1
  set +a
  export DJANGO_SETTINGS_MODULE=config.settings.testing
  .venv/bin/python backend/manage.py shell -c 'from django.db import connection; from config.database import verify_testing_database; print("Verified testing PostgreSQL version number:", verify_testing_database(connection))' &&
  .venv/bin/python -m pytest -vv -s
)
```

The preflight confirms the role can create databases without administrator privileges. The test output should show a `test_event_booking_*` database being created and destroyed and all ten tests passing. If testing fails, stop before development migration.

After that gate passes, verify the development connection and apply the migration there.

```sh
(
  set -a
  source ./.env.dev || exit 1
  set +a
  export DJANGO_SETTINGS_MODULE=config.settings.development
  .venv/bin/python backend/manage.py shell -c 'from django.db import connection; c=connection.cursor(); c.execute("SELECT current_database(), current_setting(%s)", ["server_version"]); print("Development connection:", c.fetchone()); c.close()' &&
  .venv/bin/python backend/manage.py check &&
  .venv/bin/python backend/manage.py migrate &&
  .venv/bin/python backend/manage.py migrate --check &&
  .venv/bin/python backend/manage.py showmigrations accounts
)
```

The foundation intentionally has an empty URL configuration. An HTTP 404 at `/` is expected at this milestone.

## My AI Usage

ChatGPT helped interpret the assessment and plan the backend milestones. Codex helped implement the Django scaffold, model, test isolation checks, migration and smoke tests. The isolation suite was run against the missing behavior before implementation, and the observed failure was committed locally. This surfaced the test database assumptions early and separated the JWT compatibility check from PostgreSQL verification. The original session archive checklist is in `prompts/`.
