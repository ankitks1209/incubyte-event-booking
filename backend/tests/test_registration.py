import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient


REGISTER = "/api/auth/register"


def test_registration_requires_an_email_and_password():
    response = APIClient().post(REGISTER, {}, format="json")

    assert response.status_code == 400
    assert {"email", "password"} <= response.data.keys()


@pytest.mark.django_db
def test_public_registration_creates_a_customer_with_a_hashed_password():
    password = "Example-register-92!"
    response = APIClient().post(
        REGISTER, {"email": "  Guest@Example.com  ", "password": password}, format="json"
    )

    assert response.status_code == 201
    customer = get_user_model().objects.get(email="guest@example.com")
    assert customer.check_password(password)
    assert not customer.is_staff
    assert not customer.is_superuser
    assert "password" not in response.data


def test_registration_validation_rejects_a_common_password():
    from accounts.serializers import RegistrationSerializer

    serializer = RegistrationSerializer(data={"email": "guest@example.com", "password": "password"})

    assert not serializer.is_valid()
    assert "password" in serializer.errors


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("fields", "error_field"),
    [
        ({"password": "123"}, "password"),
        ({"email": "invalid-address"}, "email"),
        ({"is_staff": True}, "is_staff"),
        ({"is_superuser": True}, "is_superuser"),
    ],
)
def test_invalid_registration_creates_no_user(fields, error_field):
    payload = {"email": "guest@example.com", "password": "Example-register-92!", **fields}
    response = APIClient().post(REGISTER, payload, format="json")

    assert response.status_code == 400
    assert error_field in response.data
    assert not get_user_model().objects.exists()


@pytest.mark.django_db
def test_duplicate_email_is_rejected_without_changing_existing_account():
    users = get_user_model().objects
    existing = users.create_user("guest@example.com", password="Original-password-49!")
    original_hash = existing.password

    response = APIClient().post(
        REGISTER, {"email": "  GUEST@Example.com ", "password": "Another-password-92!"}, format="json"
    )

    assert response.status_code == 400
    assert "email" in response.data
    assert users.count() == 1
    existing.refresh_from_db()
    assert existing.password == original_hash
