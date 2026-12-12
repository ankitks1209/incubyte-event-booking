import os
from getpass import getuser
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F403

if any(name.startswith("PG") for name in os.environ):
    raise ImproperlyConfigured("Remove ambient PG* variables before using local development settings.")

DEBUG = True
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": "incubyte_dev",
        "USER": getuser(),
        "HOST": str(Path(__file__).resolve().parents[3] / ".local-postgres"),
        "PORT": 55432,
        "OPTIONS": {"connect_timeout": 5},
    }
}
