from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from json import dumps, load
from queue import Queue
from time import monotonic, sleep
from urllib.request import Request, urlopen

import pytest
from django.contrib.auth import get_user_model
from django.db import connection, connections, transaction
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
    assert (
        APIClient().post(f"{EVENTS}/1/book", {"tickets": 1}, format="json").status_code
        == 401
    )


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
        {},
        {"ticket_count": 1},
        {"tickets": 0},
        {"tickets": -1},
        {"tickets": 1.5},
        {"tickets": 1.0},
        {"tickets": True},
        {"tickets": "1"},
        {"tickets": None},
        {"tickets": []},
        {"tickets": {}},
        {"tickets": 2_147_483_648},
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
        starts_at=now + timedelta(seconds=offset),
        available_seats=seats,
        is_deleted=deleted,
    )

    assert book(customer, event, {"tickets": 2}).status_code == expected

    event.refresh_from_db()
    assert event.available_seats == seats
    assert not Booking.objects.exists()


@pytest.mark.django_db
def test_booking_rolls_back_inventory_if_record_creation_fails(
    customer, make_event, monkeypatch
):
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
    user = get_user_model().objects.create_user(
        "booking-staff@example.com", is_staff=True
    )
    return jwt_client(user)


def test_history_requires_authentication():
    assert APIClient().get(f"{BOOKINGS}/me").status_code == 401


@pytest.mark.django_db
def test_history_is_owner_scoped_and_preserves_totals_after_price_change(
    customer, staff, make_event
):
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


def cancel(client, booking_id):
    return client.post(f"{BOOKINGS}/{booking_id}/cancel")


@pytest.fixture
def confirmed_booking(customer, make_event):
    event = make_event()
    response = book(customer, event, {"tickets": 2})
    assert response.status_code == 201
    return Booking.objects.get(pk=response.data["id"])


def test_cancellation_requires_authentication():
    assert cancel(APIClient(), 1).status_code == 401


@pytest.mark.django_db
def test_cancellation_restores_seats_and_retains_history(customer, confirmed_booking):
    booking = confirmed_booking
    event = booking.event

    response = cancel(customer, booking.pk)

    assert response.status_code == 200
    assert response.data["status"] == "cancelled"
    assert response.data["total_price"] == "20.50"
    assert response.data["cancelled_at"]
    assert cancel(customer, booking.pk).status_code == 409
    booking.refresh_from_db()
    event.refresh_from_db()
    assert booking.status == Booking.Status.CANCELLED
    assert timezone.is_aware(booking.cancelled_at)
    assert event.available_seats == 4
    assert customer.get(f"{BOOKINGS}/me").data == [response.data]


@pytest.mark.django_db
def test_cancellation_only_exposes_owned_bookings(customer, staff, confirmed_booking):
    booking = confirmed_booking
    other = get_user_model().objects.create_user("not-owner@example.com")

    for client, booking_id in (
        (jwt_client(other), booking.pk),
        (staff, booking.pk),
        (customer, booking.pk + 1),
    ):
        assert cancel(client, booking_id).status_code == 404

    booking.refresh_from_db()
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.event.available_seats == 2


@pytest.mark.django_db
@pytest.mark.parametrize("elapsed_seconds", [0, 1])
def test_cancellation_rejects_started_event(
    customer, confirmed_booking, monkeypatch, elapsed_seconds
):
    booking = confirmed_booking
    now = booking.event.starts_at + timedelta(seconds=elapsed_seconds)
    monkeypatch.setattr(timezone, "now", lambda: now)

    assert cancel(customer, booking.pk).status_code == 409

    booking.refresh_from_db()
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None
    assert booking.event.available_seats == 2


@pytest.mark.django_db
def test_cancellation_rolls_back_status_if_inventory_save_fails(
    customer, confirmed_booking, monkeypatch
):
    booking = confirmed_booking

    def fail_save(event, **kwargs):
        booking.refresh_from_db()
        assert booking.status == Booking.Status.CANCELLED
        assert event.available_seats == 4
        raise RuntimeError("inventory write failed")

    monkeypatch.setattr(Event, "save", fail_save)
    with pytest.raises(RuntimeError, match="inventory write failed"):
        cancel(customer, booking.pk)

    booking.refresh_from_db()
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None
    assert booking.event.available_seats == 2


@pytest.mark.django_db
def test_deletion_requires_all_bookings_to_be_cancelled(
    customer, staff, confirmed_booking
):
    booking = confirmed_booking
    event = booking.event
    url = f"{EVENTS}/{event.pk}"

    assert staff.delete(url).status_code == 409
    event.refresh_from_db()
    assert not event.is_deleted
    assert event.available_seats == 2
    assert cancel(customer, booking.pk).status_code == 200
    assert staff.delete(url).status_code == 204
    event.refresh_from_db()
    assert event.is_deleted
    history = customer.get(f"{BOOKINGS}/me")
    assert history.status_code == 200
    assert history.data[0]["status"] == "cancelled"
    assert history.data[0]["event"]["id"] == event.pk
    assert cancel(customer, booking.pk).status_code == 409


def wait_until_blocked(pid):
    deadline = monotonic() + 5
    with connection.cursor() as cursor:
        while monotonic() < deadline:
            cursor.execute("SELECT pg_blocking_pids(%s)", [pid])
            if cursor.fetchone()[0]:
                return
            sleep(0.01)
    pytest.fail("The request did not wait on the locked event row.")


def queue_event_requests(event, *calls, after_wait=None):
    def run(call, ready):
        worker_db = connections["default"]
        try:
            with worker_db.cursor() as cursor:
                cursor.execute("SET statement_timeout = '15s'")
                cursor.execute("SELECT pg_backend_pid()")
                ready.put(cursor.fetchone()[0])
            return call()
        finally:
            worker_db.close()

    futures = []
    with ThreadPoolExecutor(max_workers=len(calls)) as pool:
        with transaction.atomic():
            Event.objects.select_for_update().get(pk=event.pk)
            for call in calls:
                ready = Queue(maxsize=1)
                futures.append(pool.submit(run, call, ready))
                wait_until_blocked(ready.get(timeout=5))
            if after_wait is not None:
                after_wait()
        return [future.result(timeout=16) for future in futures]


@pytest.mark.django_db(transaction=True)
def test_concurrent_booking_allocates_the_last_seat_once(owner, make_event):
    event = make_event(available_seats=1)
    other = get_user_model().objects.create_user("competing-booker@example.com")

    first, second = queue_event_requests(
        event,
        lambda: book(jwt_client(owner), event, {"tickets": 1}),
        lambda: book(jwt_client(other), event, {"tickets": 1}),
    )

    assert [first.status_code, second.status_code] == [201, 409]
    event.refresh_from_db()
    assert event.available_seats == 0
    assert list(Booking.objects.values_list("user_id", flat=True)) == [owner.pk]


@pytest.mark.django_db(transaction=True)
def test_concurrent_cancellation_restores_once_and_locks_event_first(
    owner, confirmed_booking
):
    booking = confirmed_booking

    def assert_booking_is_still_unlocked():
        Booking.objects.select_for_update(nowait=True).get(pk=booking.pk)

    first, second = queue_event_requests(
        booking.event,
        lambda: cancel(jwt_client(owner), booking.pk),
        lambda: cancel(jwt_client(owner), booking.pk),
        after_wait=assert_booking_is_still_unlocked,
    )

    assert [first.status_code, second.status_code] == [200, 409]
    booking.refresh_from_db()
    assert booking.status == Booking.Status.CANCELLED
    assert booking.event.available_seats == 4


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize("book_first", [True, False])
def test_concurrent_deletion_and_booking_serialize(
    owner, staff, make_event, book_first
):
    event = make_event(available_seats=1)

    def book_one():
        return book(jwt_client(owner), event, {"tickets": 1})

    def delete_event():
        return staff.delete(f"{EVENTS}/{event.pk}")

    if book_first:
        responses = queue_event_requests(event, book_one, delete_event)
        assert [response.status_code for response in responses] == [201, 409]
    else:
        responses = queue_event_requests(event, delete_event, book_one)
        assert [response.status_code for response in responses] == [204, 404]

    event.refresh_from_db()
    assert event.is_deleted is not book_first
    assert event.available_seats == (0 if book_first else 1)
    assert Booking.objects.filter(event=event).count() == int(book_first)


@pytest.mark.django_db(transaction=True)
def test_concurrent_inventory_increment_and_booking_preserve_both(
    owner, staff, make_event
):
    event = make_event(available_seats=0)
    responses = queue_event_requests(
        event,
        lambda: staff.post(
            f"{EVENTS}/{event.pk}/add-seats", {"seats": 3}, format="json"
        ),
        lambda: book(jwt_client(owner), event, {"tickets": 2}),
    )

    assert [response.status_code for response in responses] == [200, 201]
    event.refresh_from_db()
    assert event.available_seats == 1
    assert Booking.objects.get(event=event).ticket_count == 2


@pytest.mark.django_db(transaction=True)
def test_booking_checks_start_time_again_after_lock_wait(
    owner, make_event, monkeypatch
):
    now = timezone.now()
    event = make_event(starts_at=now + timedelta(seconds=1))
    clock = [now]
    monkeypatch.setattr(timezone, "now", lambda: clock[0])

    def advance_to_start():
        clock[0] = event.starts_at

    [response] = queue_event_requests(
        event,
        lambda: book(jwt_client(owner), event, {"tickets": 1}),
        after_wait=advance_to_start,
    )

    assert response.status_code == 409
    event.refresh_from_db()
    assert event.available_seats == 4
    assert not Booking.objects.exists()


@pytest.mark.django_db
def test_inventory_capacity_reserves_room_for_cancellations(
    customer, staff, make_event
):
    maximum = 2_147_483_647
    event = make_event(available_seats=maximum, ticket_price=Decimal("9999999999.99"))
    booked = book(customer, event, {"tickets": maximum})
    assert booked.status_code == 201
    assert booked.data["total_price"] == "21474836469978525163.53"

    increment = staff.post(
        f"{EVENTS}/{event.pk}/add-seats", {"seats": 1}, format="json"
    )

    assert increment.status_code == 409
    event.refresh_from_db()
    assert event.available_seats == 0
    assert cancel(customer, booked.data["id"]).status_code == 200
    event.refresh_from_db()
    assert event.available_seats == maximum


@pytest.mark.django_db(transaction=True)
def test_booking_workflow_over_live_http(request, settings, make_event):
    settings.STATIC_URL = "/static/"
    settings.ALLOWED_HOSTS = ["localhost", "127.0.0.1", "[::1]"]
    live_server = request.getfixturevalue("live_server")
    event = make_event()
    credentials = {
        "email": "web-customer@example.com",
        "password": "RunTest-Flow-2027!",
    }

    def send(method, path, payload=None, token=None):
        headers = {"Accept": "application/json"}
        body = None
        if payload is not None:
            headers["Content-Type"] = "application/json"
            body = dumps(payload).encode()
        if token:
            headers["Authorization"] = f"Bearer {token}"
        request = Request(
            live_server.url + path, data=body, headers=headers, method=method
        )
        with urlopen(request, timeout=5) as response:
            return response.status, load(response)

    assert send("POST", "/api/auth/register", credentials)[0] == 201
    status, tokens = send("POST", "/api/auth/login", credentials)
    assert status == 200
    access = tokens["access"]
    assert tokens["refresh"]
    status, events = send("GET", EVENTS, token=access)
    assert status == 200
    assert [row["id"] for row in events] == [event.pk]

    status, booked = send("POST", f"{EVENTS}/{event.pk}/book", {"tickets": 2}, access)
    assert status == 201
    assert booked["total_price"] == "20.50"
    assert booked["status"] == "confirmed"
    assert send("GET", f"{BOOKINGS}/me", token=access) == (200, [booked])

    status, cancelled = send("POST", f"{BOOKINGS}/{booked['id']}/cancel", token=access)
    assert status == 200
    assert cancelled["status"] == "cancelled"
    assert send("GET", f"{BOOKINGS}/me", token=access) == (200, [cancelled])
    event.refresh_from_db()
    assert event.available_seats == 4
