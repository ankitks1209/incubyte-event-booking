"""PostgreSQL connection settings for the Django project."""

from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlsplit
from uuid import uuid4


TEST_DATABASE = "test_event_booking"
TEST_ROLE = "booking_test_runner"


def _neon_database(environment, prefix):
    if any(name.startswith("PG") for name in environment):
        raise ValueError("Remove ambient PG* variables before using Neon settings.")

    expected_host = environment.get(f"{prefix}_HOST", "").strip().lower()
    raw_url = environment.get(f"{prefix}_URL", "")
    if not expected_host or not raw_url:
        raise ValueError(f"Set {prefix}_HOST and {prefix}_URL.")

    try:
        url = urlsplit(raw_url)
        options = parse_qsl(url.query, strict_parsing=True)
        port = url.port if url.port is not None else 5432
    except ValueError:
        raise ValueError(f"Invalid {prefix}_URL.") from None

    if (
        url.scheme not in {"postgresql", "postgres"}
        or url.hostname != expected_host
        or not expected_host.endswith(".neon.tech")
        or "-pooler" in expected_host.partition(".")[0]
        or port != 5432
        or url.fragment
        or not url.username
        or not url.password
    ):
        raise ValueError(f"{prefix}_URL must use the verified direct Neon endpoint.")

    if sorted(options) != [("channel_binding", "require"), ("sslmode", "require")]:
        raise ValueError(f"{prefix}_URL must use SSL and required channel binding.")

    return {
        "ENGINE": "django.db.backends.postgresql",
        "HOST": expected_host,
        "PORT": port,
        "USER": unquote(url.username),
        "PASSWORD": unquote(url.password),
        "NAME": url.path.removeprefix("/"),
        "OPTIONS": {"sslmode": "require", "channel_binding": "require", "connect_timeout": 5},
    }


def development_database(environment):
    settings = _neon_database(environment, "BOOKING_DEV_DB")
    if settings["NAME"] != "neondb" or settings["USER"] == TEST_ROLE:
        raise ValueError("Development requires a development role and the neondb database.")
    return settings


def testing_database(environment):
    settings = _neon_database(environment, "BOOKING_TEST_DB")
    if settings["USER"] != TEST_ROLE or settings["NAME"] != "postgres":
        raise ValueError("Testing requires booking_test_runner on the postgres maintenance database.")
    if settings["HOST"] == environment.get("BOOKING_DEV_DB_HOST", "").strip().lower():
        raise ValueError("The testing endpoint must differ from the development endpoint.")
    settings["TEST"] = {"NAME": TEST_DATABASE}
    return settings


LOCAL_TEST_SOCKET = str(Path(__file__).resolve().parents[2] / ".local-postgres-test")
LOCAL_TEST_PORT = 55433


def local_testing_database(environment):
    if any(name.startswith("PG") for name in environment):
        raise ValueError("Remove ambient PG* variables before running local tests.")
    return {
        "ENGINE": "django.db.backends.postgresql",
        "HOST": LOCAL_TEST_SOCKET,
        "PORT": LOCAL_TEST_PORT,
        "NAME": "postgres",
        "USER": TEST_ROLE,
        "OPTIONS": {"connect_timeout": 5},
        "TEST": {"NAME": TEST_DATABASE},
    }


def verify_testing_database(connection):
    """Read the verified endpoint's catalog before Django creates a database."""
    settings = connection.settings_dict
    if (settings["NAME"], settings["USER"]) != ("postgres", TEST_ROLE):
        raise ValueError("The database connection must use the testing maintenance role.")
    if (settings["HOST"], str(settings["PORT"])) != (LOCAL_TEST_SOCKET, str(LOCAL_TEST_PORT)):
        raise ValueError("The connection must use the private local testing socket.")
    disposable_name = f"{TEST_DATABASE}_{uuid4().hex[:16]}"
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT current_database(), current_user,
                       current_setting('server_version_num')::integer,
                       rolcreatedb, rolsuper OR rolcreaterole OR rolreplication OR rolbypassrls,
                       EXISTS (SELECT 1 FROM pg_auth_members WHERE member = pg_roles.oid),
                       EXISTS (SELECT 1 FROM pg_database WHERE datname = 'incubyte_dev'),
                       EXISTS (SELECT 1 FROM pg_database WHERE datname = %s)
                  FROM pg_roles WHERE rolname = current_user
                """,
                [disposable_name],
            )
            name, role, version, can_create, elevated, memberships, has_dev, already_exists = cursor.fetchone()
    finally:
        connection.close()

    if (name, role) != ("postgres", TEST_ROLE) or version < 140000:
        raise ValueError("Unexpected test database identity or PostgreSQL version.")
    if has_dev:
        raise ValueError("Refusing to test on a cluster containing incubyte_dev.")
    if not can_create or elevated or memberships:
        raise ValueError("Testing role needs CREATEDB and must have no administrator privileges.")
    if already_exists:
        raise ValueError("The disposable test database already exists. Stop and verify its ownership.")
    settings["TEST"]["NAME"] = disposable_name
    return version
