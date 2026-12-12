from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone as utc_timezone
from decimal import Decimal
from threading import Barrier

import pytest
from django.contrib.auth import get_user_model
from django.db import connections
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


def test_search_requires_authentication():
    assert APIClient().get(f"{EVENTS}/search").status_code == 401


@pytest.mark.django_db
@pytest.mark.parametrize(
    "filters",
    [
        {"name": "concert"},
        {"venue": "hall"},
        {"category": "music"},
        {"date_from": "2030-01-02", "date_to": "2030-01-02"},
        {"price_min": "125.50", "price_max": "125.50"},
        {"name": "concert", "venue": "hall", "category": "music",
         "date_from": "2030-01-02", "price_max": "126.00"},
    ],
)
def test_search_filters_upcoming_events(customer_client, make_event, monkeypatch, filters):
    now = datetime(2030, 1, 1, tzinfo=utc_timezone.utc)
    monkeypatch.setattr(timezone, "now", lambda: now)
    matching = make_event("MATCH", starts_at=now + timedelta(days=1, hours=23))
    make_event(
        "OTHER", name="Football Final", venue="Stadium", category="Sports",
        starts_at=now + timedelta(days=2), ticket_price="300.00",
    )
    make_event("DELETED", starts_at=matching.starts_at, is_deleted=True)
    make_event("PAST", starts_at=now - timedelta(days=1))
    if len(filters) > 2:
        make_event("CONCERT", venue="Stadium", starts_at=matching.starts_at)
        make_event("HALL", name="Orchestra", starts_at=matching.starts_at)

    response = customer_client.get(f"{EVENTS}/search", filters)

    assert response.status_code == 200
    assert [event["id"] for event in response.data] == [matching.pk]


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("filters", "field"),
    [
        ({"date_from": "invalid"}, "date_from"),
        ({"date_from": "2030-01-02", "date_to": "2030-01-01"}, "date_to"),
        ({"price_min": "-1"}, "price_min"),
        ({"price_max": "abc"}, "price_max"),
        ({"price_min": "2.00", "price_max": "1.00"}, "price_max"),
    ],
)
def test_search_rejects_invalid_ranges(customer_client, filters, field):
    response = customer_client.get(f"{EVENTS}/search", filters)

    assert response.status_code == 400
    assert field in response.data


@pytest.fixture
def update_payload(event_payload):
    return {key: value for key, value in event_payload.items() if key != "available_seats"}


def test_update_requires_authentication():
    assert APIClient().put(f"{EVENTS}/1", {}, format="json").status_code == 401


@pytest.mark.django_db
def test_customer_cannot_update_event(customer_client, make_event, update_payload):
    event = make_event("ORIGINAL")

    response = customer_client.put(f"{EVENTS}/{event.pk}", update_payload, format="json")

    assert response.status_code == 403
    event.refresh_from_db()
    assert event.event_code == "ORIGINAL"


@pytest.mark.django_db
def test_staff_update_can_keep_its_code_and_reschedule_a_past_event(
    staff_client, make_event, update_payload
):
    event = make_event("LIVE-01", starts_at=timezone.now() - timedelta(days=1), available_seats=7)
    update_payload.update(name="Rescheduled Concert", ticket_price="200.00")

    response = staff_client.put(f"{EVENTS}/{event.pk}", update_payload, format="json")

    assert response.status_code == 200
    assert response.data["event_code"] == "LIVE-01"
    assert response.data["available_seats"] == 7
    event.refresh_from_db()
    assert event.name == "Rescheduled Concert"
    assert event.ticket_price == Decimal("200.00")
    assert event.starts_at > timezone.now()
    update_payload["event_code"] = " revised "
    assert staff_client.put(f"{EVENTS}/{event.pk}", update_payload, format="json").status_code == 200
    event.refresh_from_db()
    assert event.event_code == "REVISED"


@pytest.mark.django_db
@pytest.mark.parametrize("deleted", [False, True])
def test_update_rejects_duplicate_code_without_saving_other_fields(
    staff_client, make_event, update_payload, deleted
):
    event = make_event("ORIGINAL", name="Original")
    make_event("LIVE-01", is_deleted=deleted)

    response = staff_client.put(f"{EVENTS}/{event.pk}", update_payload, format="json")

    assert response.status_code == 400
    assert "event_code" in response.data
    event.refresh_from_db()
    assert event.event_code == "ORIGINAL"
    assert event.name == "Original"


@pytest.mark.django_db
@pytest.mark.parametrize(("field", "value"), [("available_seats", 50), ("is_deleted", True)])
def test_update_rejects_inventory_and_lifecycle_fields(
    staff_client, make_event, update_payload, field, value
):
    event = make_event("LIVE-01")

    response = staff_client.put(
        f"{EVENTS}/{event.pk}", {**update_payload, field: value}, format="json"
    )

    assert response.status_code == 400
    assert field in response.data
    event.refresh_from_db()
    assert event.available_seats == 20
    assert not event.is_deleted


@pytest.mark.django_db
def test_update_requires_all_metadata_fields(staff_client, make_event):
    event = make_event("LIVE-01")

    response = staff_client.put(f"{EVENTS}/{event.pk}", {"name": "New"}, format="json")

    assert response.status_code == 400
    assert "starts_at" in response.data
    event.refresh_from_db()
    assert event.name == "Evening Concert"


@pytest.mark.django_db
def test_update_returns_404_for_missing_and_deleted_events(staff_client, make_event, update_payload):
    event = make_event("LIVE-01", is_deleted=True)

    for pk in (event.pk, event.pk + 1):
        assert staff_client.put(f"{EVENTS}/{pk}", update_payload, format="json").status_code == 404


def test_add_seats_requires_authentication():
    assert APIClient().post(f"{EVENTS}/1/add-seats", {}, format="json").status_code == 401


@pytest.mark.django_db
def test_customer_cannot_add_seats(customer_client, make_event):
    event = make_event("LIVE-01")

    response = customer_client.post(f"{EVENTS}/{event.pk}/add-seats", {"seats": 3}, format="json")

    assert response.status_code == 403
    event.refresh_from_db()
    assert event.available_seats == 20


@pytest.mark.django_db
def test_staff_can_add_seats_to_a_sold_out_event(staff_client, make_event):
    event = make_event("LIVE-01", available_seats=0)

    response = staff_client.post(f"{EVENTS}/{event.pk}/add-seats", {"seats": 50}, format="json")

    assert response.status_code == 200
    assert response.data["available_seats"] == 50
    event.refresh_from_db()
    assert event.available_seats == 50


@pytest.mark.django_db
@pytest.mark.parametrize("payload", [{}, {"seats": 0}, {"seats": -1}, {"seats": True},
                                     {"seats": 1.0}, {"seats": "1"}, {"seats": None}])
def test_add_seats_rejects_invalid_quantities(staff_client, make_event, payload):
    event = make_event("LIVE-01")

    response = staff_client.post(f"{EVENTS}/{event.pk}/add-seats", payload, format="json")

    assert response.status_code == 400
    assert "seats" in response.data
    event.refresh_from_db()
    assert event.available_seats == 20


@pytest.mark.django_db
def test_add_seats_rejects_overflow(staff_client, make_event):
    event = make_event("LIVE-01", available_seats=2_147_483_647)

    response = staff_client.post(f"{EVENTS}/{event.pk}/add-seats", {"seats": 1}, format="json")

    assert response.status_code == 409
    event.refresh_from_db()
    assert event.available_seats == 2_147_483_647


@pytest.mark.django_db
def test_add_seats_returns_404_for_missing_and_deleted_events(staff_client, make_event):
    event = make_event("LIVE-01", is_deleted=True)

    for pk in (event.pk, event.pk + 1):
        response = staff_client.post(f"{EVENTS}/{pk}/add-seats", {"seats": 1}, format="json")
        assert response.status_code == 404

    event.refresh_from_db()
    assert event.available_seats == 20


@pytest.mark.django_db(transaction=True)
def test_concurrent_add_seats_preserves_both_increments(make_event):
    event = make_event("LIVE-01")
    users = [
        get_user_model().objects.create_user(f"staff-{index}@example.com", is_staff=True)
        for index in range(2)
    ]
    start = Barrier(2)

    def add(user, seats):
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(user)}")
        connection = connections["default"]
        try:
            with connection.cursor() as cursor:
                cursor.execute("SET statement_timeout = '5s'")
            start.wait(timeout=5)
            return client.post(f"{EVENTS}/{event.pk}/add-seats", {"seats": seats}, format="json")
        finally:
            connection.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(add, users[0], 2)
        second = pool.submit(add, users[1], 3)
        assert first.result(timeout=12).status_code == 200
        assert second.result(timeout=12).status_code == 200

    event.refresh_from_db()
    assert event.available_seats == 25


def test_delete_requires_authentication():
    assert APIClient().delete(f"{EVENTS}/1").status_code == 401


@pytest.mark.django_db
def test_customer_cannot_delete_event(customer_client, make_event):
    event = make_event("LIVE-01")

    response = customer_client.delete(f"{EVENTS}/{event.pk}")

    assert response.status_code == 403
    event.refresh_from_db()
    assert not event.is_deleted


@pytest.mark.django_db
def test_staff_soft_delete_hides_event_and_reserves_its_code(
    staff_client, customer_client, make_event, event_payload
):
    event = make_event("LIVE-01")
    unaffected = make_event("OTHER")

    response = staff_client.delete(f"{EVENTS}/{event.pk}")

    assert response.status_code == 204
    assert response.content == b""
    event.refresh_from_db()
    assert event.is_deleted
    assert event.available_seats == 20
    for url in (EVENTS, f"{EVENTS}/search"):
        discovery = customer_client.get(url)
        assert discovery.status_code == 200
        assert [row["id"] for row in discovery.data] == [unaffected.pk]

    duplicate = staff_client.post(EVENTS, event_payload, format="json")
    assert duplicate.status_code == 400
    assert "event_code" in duplicate.data


@pytest.mark.django_db
def test_delete_returns_404_for_missing_and_deleted_events(staff_client, make_event):
    event = make_event("LIVE-01", is_deleted=True)

    for pk in (event.pk, event.pk + 1):
        assert staff_client.delete(f"{EVENTS}/{pk}").status_code == 404


@pytest.mark.django_db(transaction=True)
def test_update_metadata_works_outside_a_write_transaction(staff_client, make_event):
    event = make_event("LIVE-01")
    staff_client.raise_request_exception = False

    response = staff_client.options(f"{EVENTS}/{event.pk}")

    assert response.status_code == 200
    assert "PUT" in response.data["actions"]
