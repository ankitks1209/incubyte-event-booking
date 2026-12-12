import os

from config.database import local_testing_database

from .base import *  # noqa: F403

DATABASES = {"default": local_testing_database(os.environ)}
