import os

from config.database import testing_database

from .base import *  # noqa: F403

DATABASES = {"default": testing_database(os.environ)}
