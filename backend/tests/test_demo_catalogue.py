from datetime import timedelta

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone

from events.models import Event


def test_demo_command_refuses_test_settings():
    with pytest.raises(CommandError, match="local development settings"):
        call_command("seed_demo_events", start_date="2099-07-01")


def test_demo_command_rejects_the_wrong_database_even_with_local_settings(settings):
    settings.SETTINGS_MODULE = "config.settings.local_development"
    with pytest.raises(CommandError, match="verified local development database"):
        call_command("seed_demo_events", start_date="2099-07-01")


@pytest.mark.django_db
def test_demo_catalogue_is_balanced_repeatable_and_preserves_records():
    from events.management.commands.seed_demo_events import seed_catalogue

    start = timezone.localdate() + timedelta(days=7)
    first = seed_catalogue(start)
    assert first == 15
    events = Event.objects.order_by("starts_at")
    assert events.count() == 15
    assert {event.category for event in events} == {
        "Culture",
        "Sports",
        "Music",
        "Technology",
        "Comedy",
    }
    assert all(
        events.filter(category=category).count() == 3
        for category in {event.category for event in events}
    )
    assert all(event.starts_at > timezone.now() for event in events)
    assert events.filter(available_seats=0).exists()
    assert events.filter(available_seats__range=(1, 3)).exists()
    assert len({event.ticket_price for event in events}) > 3
    assert len({event.venue for event in events}) > 3

    event = events.first()
    event.name = "Locally edited event"
    event.is_deleted = True
    event.save()
    assert seed_catalogue(start) == 0
    event.refresh_from_db()
    assert event.name == "Locally edited event"
    assert event.is_deleted
    assert events.count() == 15
