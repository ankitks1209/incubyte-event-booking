from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from bookings.models import Booking
from events.models import Event

EVENTS = "/api/events"
BOOKINGS = "/api/bookings"


@pytest.fixture
def make_event():
    def create(**overrides):
        fields = {
            "event_code": "BOOK-01",
            "name": "Concert",
            "venue": "Hall",
            "category": "Music",
            "starts_at": timezone.now() + timedelta(days=1),
            "ticket_price": Decimal("10.25"),
            "available_seats": 4,
        }
        return Event.objects.create(**{**fields, **overrides})

    return create


def jwt_client(user):
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(user)}")
    return client


@pytest.fixture
def owner():
    return get_user_model().objects.create_user("owner@example.com")


@pytest.fixture
def customer(owner):
    return jwt_client(owner)


def book(client, event, payload):
    return client.post(f"{EVENTS}/{event.pk}/book", payload, format="json")


def test_booking_requires_authentication():
    assert APIClient().post(f"{EVENTS}/1/book", {"tickets": 1}, format="json").status_code == 401


@pytest.mark.django_db
def test_booking_decrements_inventory_and_snapshots_total(customer, owner, make_event):
    event = make_event()

    response = book(customer, event, {"tickets": 3})

    assert response.status_code == 201
    row = Booking.objects.get(pk=response.data["id"])
    assert row.user == owner
    assert row.event == event
    assert row.ticket_count == 3
    assert row.total_price == Decimal("30.75")
    assert response.data["total_price"] == "30.75"
    assert response.data["status"] == "confirmed"
    assert response.data["event"]["id"] == event.pk
    event.refresh_from_db()
    assert event.available_seats == 1


@pytest.mark.django_db
@pytest.mark.parametrize(
    "payload",
    [
        {}, {"ticket_count": 1}, {"tickets": 0}, {"tickets": -1}, {"tickets": 1.5},
        {"tickets": 1.0}, {"tickets": True}, {"tickets": "1"}, {"tickets": None},
        {"tickets": []}, {"tickets": {}}, {"tickets": 2_147_483_648},
    ],
)
def test_booking_rejects_invalid_quantities(customer, make_event, payload):
    event = make_event()

    response = book(customer, event, payload)

    assert response.status_code == 400
    assert "tickets" in response.data
    assert not Booking.objects.exists()
    event.refresh_from_db()
    assert event.available_seats == 4


@pytest.mark.django_db
def test_booking_rejects_client_supplied_totals(customer, make_event):
    event = make_event()

    response = book(customer, event, {"tickets": 1, "total_price": "0.01"})

    assert response.status_code == 400
    assert "total_price" in response.data
    assert not Booking.objects.exists()
    event.refresh_from_db()
    assert event.available_seats == 4


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("offset", "seats", "deleted", "expected"),
    [
        (0, 4, False, 409),
        (-1, 4, False, 409),
        (1, 0, False, 409),
        (1, 1, False, 409),
        (1, 4, True, 404),
    ],
)
def test_booking_rejects_unavailable_events(
    customer, make_event, monkeypatch, offset, seats, deleted, expected
):
    now = timezone.now()
    monkeypatch.setattr(timezone, "now", lambda: now)
    event = make_event(
        starts_at=now + timedelta(seconds=offset), available_seats=seats, is_deleted=deleted
    )

    assert book(customer, event, {"tickets": 2}).status_code == expected

    event.refresh_from_db()
    assert event.available_seats == seats
    assert not Booking.objects.exists()


@pytest.mark.django_db
def test_booking_rolls_back_inventory_if_record_creation_fails(customer, make_event, monkeypatch):
    event = make_event()

    def fail_create(**kwargs):
        event.refresh_from_db()
        assert event.available_seats == 2
        raise RuntimeError("booking write failed")

    monkeypatch.setattr(Booking.objects, "create", fail_create)

    with pytest.raises(RuntimeError, match="booking write failed"):
        book(customer, event, {"tickets": 2})

    event.refresh_from_db()
    assert event.available_seats == 4
    assert not Booking.objects.exists()


@pytest.fixture
def staff():
    user = get_user_model().objects.create_user("booking-staff@example.com", is_staff=True)
    return jwt_client(user)


def test_history_requires_authentication():
    assert APIClient().get(f"{BOOKINGS}/me").status_code == 401


@pytest.mark.django_db
def test_history_is_owner_scoped_and_preserves_totals_after_price_change(customer, staff, make_event):
    event = make_event()
    other = get_user_model().objects.create_user("other-booker@example.com")
    first = book(customer, event, {"tickets": 2})
    hidden = book(jwt_client(other), event, {"tickets": 1})
    assert first.status_code == hidden.status_code == 201
    price_update = staff.put(
        f"{EVENTS}/{event.pk}",
        {
            "event_code": event.event_code,
            "name": event.name,
            "venue": event.venue,
            "category": event.category,
            "starts_at": event.starts_at.isoformat(),
            "ticket_price": "99.00",
        },
        format="json",
    )
    assert price_update.status_code == 200
    latest = book(customer, event, {"tickets": 1})
    assert latest.status_code == 201

    response = customer.get(f"{BOOKINGS}/me", {"user": other.pk})

    assert response.status_code == 200
    assert [row["id"] for row in response.data] == [latest.data["id"], first.data["id"]]
    assert [row["total_price"] for row in response.data] == ["99.00", "20.50"]
    assert response.data[1]["event"]["starts_at"] == price_update.data["starts_at"]
    assert staff.get(f"{BOOKINGS}/me").data == []
