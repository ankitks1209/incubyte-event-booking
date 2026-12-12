import getpass
import warnings

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Create a staff account for the booking API using a private password prompt."

    def add_arguments(self, parser):
        parser.add_argument("email")

    def handle(self, *args, **options):
        user_model = get_user_model()
        users = user_model._default_manager
        email = users.normalize_email(options["email"])
        user = user_model(email=email)
        try:
            user.full_clean(exclude=["password"], validate_unique=False, validate_constraints=False)
        except ValidationError as exc:
            raise CommandError(" ".join(exc.messages)) from exc
        if users.filter(email=email).exists():
            raise CommandError("An account with this email already exists.")

        try:
            with warnings.catch_warnings():
                warnings.simplefilter("error", getpass.GetPassWarning)
                password = getpass.getpass("Password: ")
                confirmation = getpass.getpass("Confirm password: ")
        except (getpass.GetPassWarning, EOFError, KeyboardInterrupt) as exc:
            raise CommandError("Enter the password in an interactive terminal with hidden input.") from exc
        if password != confirmation:
            raise CommandError("Passwords do not match.")
        try:
            validate_password(password, user)
        except ValidationError as exc:
            raise CommandError(" ".join(exc.messages)) from exc

        user.set_password(password)
        _, created = users.get_or_create(
            email=email,
            defaults={"password": user.password, "is_staff": True},
        )
        if not created:
            raise CommandError("An account with this email already exists.")
        self.stdout.write(self.style.SUCCESS("Staff account created."))

