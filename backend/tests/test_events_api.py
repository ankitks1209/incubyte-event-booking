from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from events.models import Event
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

EVENTS = "/api/events"


@pytest.fixture
def event_payload():
    return {
        "event_code": "  live-01  ",
        "name": "Evening Concert",
        "venue": "Main Hall",
        "category": "Music",
        "starts_at": (timezone.now() + timedelta(days=2)).isoformat(),
        "ticket_price": "125.50",
        "available_seats": 20,
    }


@pytest.fixture
def staff_client():
    return authenticated_client("events-staff@example.com", is_staff=True)


def authenticated_client(email, *, is_staff=False):
    user = get_user_model().objects.create_user(email, is_staff=is_staff)
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(user)}")
    return client


def test_event_creation_requires_authentication():
    assert APIClient().post(EVENTS, {}, format="json").status_code == 401


@pytest.mark.django_db
def test_customer_cannot_create_an_event(event_payload):
    customer = authenticated_client("events-customer@example.com")

    response = customer.post(EVENTS, event_payload, format="json")

    assert response.status_code == 403
    assert not Event.objects.exists()


@pytest.mark.django_db
def test_staff_creates_an_event_with_canonical_code(staff_client, event_payload):
    response = staff_client.post(EVENTS, event_payload, format="json")

    assert response.status_code == 201
    assert response.data["event_code"] == "LIVE-01"
    assert response.data["ticket_price"] == "125.50"
    event = Event.objects.get(pk=response.data["id"])
    assert event.event_code == "LIVE-01"
    assert event.ticket_price == Decimal("125.50")
    assert event.available_seats == 20


@pytest.mark.django_db
def test_duplicate_event_code_returns_field_error(staff_client, event_payload):
    assert staff_client.post(EVENTS, event_payload, format="json").status_code == 201

    response = staff_client.post(
        EVENTS, {**event_payload, "event_code": "Live-01"}, format="json"
    )

    assert response.status_code == 400
    assert "event_code" in response.data
    assert Event.objects.count() == 1


@pytest.mark.django_db
@pytest.mark.parametrize("seats", [-1, True, 1.0, "1"])
def test_event_creation_requires_nonnegative_json_integer_inventory(staff_client, event_payload, seats):
    response = staff_client.post(
        EVENTS, {**event_payload, "available_seats": seats}, format="json"
    )

    assert response.status_code == 400
    assert "available_seats" in response.data
    assert not Event.objects.exists()


@pytest.fixture
def customer_client():
    return authenticated_client("events-customer@example.com")


@pytest.fixture
def make_event(event_payload):
    def create(code, **overrides):
        return Event.objects.create(**{**event_payload, "event_code": code, **overrides})

    return create


def test_listing_requires_authentication():
    assert APIClient().get(EVENTS).status_code == 401


@pytest.mark.django_db
def test_listing_returns_upcoming_active_events_in_start_order(
    customer_client, staff_client, make_event, monkeypatch
):
    now = timezone.now()
    monkeypatch.setattr(timezone, "now", lambda: now)
    later = make_event("LATER", starts_at=now + timedelta(days=2))
    first = make_event("FIRST", starts_at=now + timedelta(days=1), available_seats=0)
    make_event("STARTED", starts_at=now)
    make_event("PAST", starts_at=now - timedelta(days=1))
    make_event("DELETED", starts_at=now + timedelta(days=1), is_deleted=True)

    for client in (customer_client, staff_client):
        response = client.get(EVENTS)

        assert response.status_code == 200
        assert [event["id"] for event in response.data] == [first.pk, later.pk]
        assert response.data[0]["available_seats"] == 0
