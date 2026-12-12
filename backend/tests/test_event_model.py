from datetime import timedelta
from decimal import Decimal

import pytest
from django.apps import apps
from django.db import IntegrityError, transaction
from django.utils import timezone


def event_model():
    return apps.get_model("events", "Event")


@pytest.fixture
def event_values():
    return {
        "event_code": "  gig-01  ",
        "name": "Evening Concert",
        "venue": "Main Hall",
        "category": "Music",
        "starts_at": timezone.now() + timedelta(days=2),
        "ticket_price": Decimal("125.50"),
        "available_seats": 20,
    }


def test_event_model_is_registered():
    assert event_model()._meta.label == "events.Event"


@pytest.mark.django_db
def test_event_persists_canonical_code_price_and_start(event_values):
    event = event_model().objects.create(**event_values)
    event.refresh_from_db()

    assert event.pk
    assert event.event_code == "GIG-01"
    assert event.ticket_price == Decimal("125.50")
    assert event.starts_at == event_values["starts_at"]
    assert timezone.is_aware(event.starts_at)
    assert event.available_seats == 20
    assert event.is_deleted is False
    assert event.created_at <= event.updated_at


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("field", "invalid_value"),
    [
        ("event_code", ""),
        ("event_code", "gig-02"),
        ("event_code", " GIG-02 "),
        ("ticket_price", Decimal("-0.01")),
        ("available_seats", -1),
    ],
)
def test_database_rejects_invalid_event_updates(event_values, field, invalid_value):
    events = event_model().objects
    event = events.create(**event_values)

    with pytest.raises(IntegrityError), transaction.atomic():
        events.filter(pk=event.pk).update(**{field: invalid_value})

    event.refresh_from_db()
    expected = "GIG-01" if field == "event_code" else event_values[field]
    assert getattr(event, field) == expected


@pytest.mark.django_db
def test_soft_deleted_event_keeps_its_code(event_values):
    events = event_model().objects
    events.create(**event_values, is_deleted=True)

    with pytest.raises(IntegrityError), transaction.atomic():
        events.create(**{**event_values, "event_code": "Gig-01"})
