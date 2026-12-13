from datetime import date, datetime, time, timedelta, timezone as utc
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction
from django.utils import timezone

from events.models import Event

CATALOGUE = (
    ("Music", "Riverside Quartet", "Juniper Music Hall", "750.00", 36),
    ("Culture", "Gallery After Hours", "The Amber Gallery", "450.00", 19),
    ("Sports", "Saturday on the Clay Court", "Cedar Tennis Club", "300.00", 0),
    ("Technology", "Local Tech Forum", "Signal Workshop", "1200.00", 58),
    ("Comedy", "The Late Laugh", "Southbank Room", "550.00", 3),
    ("Music", "Songs from the Harbour", "Old Town Cellar", "900.00", 2),
    ("Culture", "Ink and Paper Workshop", "Studio Marigold", "600.00", 12),
    ("Sports", "Canal Route Cycling", "North Gate Pavilion", "0.00", 25),
    ("Technology", "Build Your First Robot", "Foundry Lab", "1450.00", 14),
    ("Comedy", "Small Room Stand-up", "The Side Stage", "400.00", 0),
    ("Music", "An Evening of Improvisation", "Arbor Theatre", "1100.00", 42),
    ("Culture", "Making Sense of Maps", "The Print Room", "250.00", 16),
    ("Sports", "Community Badminton Doubles", "Eastwood Sports Hall", "380.00", 2),
    ("Technology", "Open Hardware Night", "The Circuit Studio", "0.00", 21),
    ("Comedy", "Off Script", "Magnolia Studio", "650.00", 44),
)


@transaction.atomic
def seed_catalogue(start):
    inserted = 0
    for index, (category, name, venue, price, seats) in enumerate(CATALOGUE):
        day = start + timedelta(days=index)
        _, created = Event.objects.get_or_create(
            event_code=f"DEMO-{start:%Y%m%d}-{index + 1:02d}",
            defaults={
                "category": category,
                "name": name,
                "venue": venue,
                "starts_at": datetime.combine(
                    day, time(hour=10 + index % 9), tzinfo=utc.utc
                ),
                "ticket_price": Decimal(price),
                "available_seats": seats,
            },
        )
        inserted += created
    return inserted


def verify_local_database():
    if settings.SETTINGS_MODULE != "config.settings.local_development":
        raise CommandError("Demo events require local development settings.")

    expected = Path(__file__).resolve().parents[4] / ".local-postgres"
    configured = connection.settings_dict
    error = "Demo events require the verified local development database."
    if (
        configured["NAME"] != "incubyte_dev"
        or Path(configured["HOST"]).resolve() != expected
        or str(configured["PORT"]) != "55432"
    ):
        raise CommandError(error)
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT current_database(), current_setting('data_directory'), inet_server_addr() IS NULL"
        )
        database, data_dir, unix_socket = cursor.fetchone()
    if (
        database != "incubyte_dev"
        or Path(data_dir).resolve() != expected / "data"
        or not unix_socket
    ):
        raise CommandError(error)


class Command(BaseCommand):
    help = (
        "Add a batch of fictional upcoming events to the local development catalogue."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--start-date", required=True, help="First event date in YYYY-MM-DD."
        )

    def handle(self, *args, **options):
        verify_local_database()
        try:
            start = date.fromisoformat(options["start_date"])
        except ValueError as exc:
            raise CommandError("Enter a future start date in YYYY-MM-DD form.") from exc
        if start.isoformat() != options["start_date"] or start <= timezone.localdate():
            raise CommandError("Enter a future start date in YYYY-MM-DD form.")
        if start > date.max - timedelta(days=len(CATALOGUE) - 1):
            raise CommandError("The complete demo batch must fit within the calendar.")
        inserted = seed_catalogue(start)
        self.stdout.write(
            f"Created {inserted} demo events. Skipped {len(CATALOGUE) - inserted}."
        )
