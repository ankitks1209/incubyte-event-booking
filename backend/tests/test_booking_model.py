from datetime import timedelta
from decimal import Decimal

import pytest
from django.apps import apps
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models.deletion import ProtectedError
from django.utils import timezone

from events.models import Event


@pytest.fixture
def booking_model():
    return apps.get_model("bookings", "Booking")


@pytest.fixture
def booking_fields():
    event = Event.objects.create(
        event_code="BOOK-01",
        name="Concert",
        venue="Hall",
        category="Music",
        starts_at=timezone.now() + timedelta(days=1),
        ticket_price=Decimal("10.25"),
        available_seats=10,
    )
    user = get_user_model().objects.create_user("booking-owner@example.com")
    return {
        "event": event,
        "user": user,
        "ticket_count": 2,
        "total_price": Decimal("20.50"),
    }


def test_booking_model_is_registered():
    assert apps.get_model("bookings", "Booking")._meta.db_table == "bookings_booking"


@pytest.mark.django_db
def test_booking_preserves_user_event_and_historical_total(
    booking_model, booking_fields
):
    booking = booking_model.objects.create(**booking_fields)
    booking.refresh_from_db()

    assert booking.user == booking_fields["user"]
    assert booking.event == booking_fields["event"]
    assert booking.ticket_count == 2
    assert booking.total_price == Decimal("20.50")
    assert booking.status == "confirmed"
    assert timezone.is_aware(booking.booked_at)
    assert booking.cancelled_at is None
    for related in (booking.user, booking.event):
        with pytest.raises(ProtectedError):
            related.delete()


@pytest.mark.django_db
@pytest.mark.parametrize(
    "invalid",
    [
        {"ticket_count": 0},
        {"ticket_count": -1},
        {"total_price": Decimal("-0.01")},
        {"status": "unknown"},
        {"status": "cancelled"},
        {"status": "confirmed", "cancelled_at": "2030-01-01T00:00:00Z"},
    ],
)
def test_database_rejects_invalid_booking_state(booking_model, booking_fields, invalid):
    with pytest.raises(IntegrityError), transaction.atomic():
        booking_model.objects.create(**{**booking_fields, **invalid})

    assert not booking_model.objects.exists()
