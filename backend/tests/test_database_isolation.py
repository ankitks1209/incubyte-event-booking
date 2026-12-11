import unittest

from config import database


TEST_HOST = "ep-assessment-testing.ap-southeast-1.aws.neon.tech"
DEV_HOST = "ep-assessment-development.ap-southeast-1.aws.neon.tech"
PROD_HOST = "ep-assessment-production.ap-southeast-1.aws.neon.tech"
TEST_URL = (
    f"postgresql://booking_test_runner:fake-password@{TEST_HOST}"
    "/postgres?sslmode=require&channel_binding=require"
)


class TestDatabaseIsolation(unittest.TestCase):
    def settings(self, **overrides):
        env = {
            "BOOKING_TEST_DB_URL": TEST_URL,
            "BOOKING_TEST_DB_HOST": TEST_HOST,
            **overrides,
        }
        return database.testing_database(env)

    def test_requires_test_url_and_independent_host(self):
        for key in ("BOOKING_TEST_DB_URL", "BOOKING_TEST_DB_HOST"):
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.settings(**{key: ""})

    def test_rejects_development_and_production_endpoints(self):
        for host in (DEV_HOST, PROD_HOST):
            with self.subTest(host=host), self.assertRaises(ValueError):
                self.settings(BOOKING_TEST_DB_URL=TEST_URL.replace(TEST_HOST, host))

    def test_rejects_other_roles_databases_or_connection_overrides(self):
        invalid_urls = (
            TEST_URL.replace("booking_test_runner", "neondb_owner"),
            TEST_URL.replace("/postgres?", "/neondb?"),
            TEST_URL + "&hostaddr=192.0.2.42",
            TEST_URL.replace("sslmode=require", "sslmode=disable"),
        )
        for url in invalid_urls:
            with self.subTest(url=url), self.assertRaises(ValueError):
                self.settings(BOOKING_TEST_DB_URL=url)

    def test_rejects_ambient_libpq_routing(self):
        for key in ("PGSERVICE", "PGHOSTADDR"):
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.settings(**{key: "override"})

    def test_valid_settings_pin_djangos_disposable_database(self):
        settings = self.settings()
        self.assertEqual(settings["HOST"], TEST_HOST)
        self.assertEqual(settings["USER"], "booking_test_runner")
        self.assertEqual(settings["NAME"], "postgres")
        self.assertEqual(settings["TEST"]["NAME"], "test_event_booking")
