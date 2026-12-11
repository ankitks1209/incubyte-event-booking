from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.db import connection
from django.test.runner import DiscoverRunner

from config.database import verify_testing_database

class IsolatedTestRunner(DiscoverRunner):
    def run_tests(self, test_labels, **kwargs):
        if settings.SETTINGS_MODULE != "config.settings.testing":
            raise ImproperlyConfigured("Database tests require config.settings.testing.")
        verify_testing_database(connection)
        return super().run_tests(test_labels, **kwargs)
