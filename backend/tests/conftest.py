import pytest
from django.conf import settings
from django.db import connection

from config.database import verify_testing_database


@pytest.fixture(scope="session")
def django_db_modify_db_settings(django_db_blocker):
    if settings.SETTINGS_MODULE != "config.settings.testing":
        pytest.fail("Database tests require config.settings.testing.")
    with django_db_blocker.unblock():
        verify_testing_database(connection)
