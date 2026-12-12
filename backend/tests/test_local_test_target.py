import os
import unittest
from pathlib import Path
from unittest.mock import patch


class LocalTestTargetTests(unittest.TestCase):
    def test_test_settings_use_a_separate_local_cluster(self):
        from runpy import run_module

        with patch.dict(os.environ, {"BOOKING_SECRET_KEY": "settings-only-test"}, clear=True):
            config = run_module("config.settings.testing")["DATABASES"]["default"]

        project = Path(__file__).resolve().parents[2]
        self.assertEqual(config["HOST"], str(project / ".local-postgres-test"))
        self.assertEqual(str(config["PORT"]), "55433")
        self.assertEqual(config["NAME"], "postgres")
        self.assertEqual(config["USER"], "booking_test_runner")
        self.assertTrue(config["TEST"]["NAME"].startswith("test_event_booking"))
