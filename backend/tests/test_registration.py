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
