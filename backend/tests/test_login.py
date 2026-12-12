import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.tokens import RefreshToken


LOGIN = "/api/auth/login"
PASSWORD = "Example-login-92!"


def test_login_requires_email_and_password():
    response = APIClient().post(LOGIN, {}, format="json")

    assert response.status_code == 400
    assert {"email", "password"} <= response.data.keys()


@pytest.mark.django_db
def test_login_returns_access_and_refresh_tokens_for_the_user():
    user = get_user_model().objects.create_user("guest@example.com", password=PASSWORD)

    response = APIClient().post(
        LOGIN, {"email": "  Guest@Example.com  ", "password": PASSWORD}, format="json"
    )

    assert response.status_code == 200
    authentication = JWTAuthentication()
    access_token = authentication.get_validated_token(response.data["access"])
    assert authentication.get_user(access_token) == user
    refresh_token = RefreshToken(response.data["refresh"])
    assert authentication.get_user(refresh_token.access_token) == user


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("email", "password", "is_active"),
    [
        ("guest@example.com", "wrong-password", True),
        ("unknown@example.com", PASSWORD, True),
        ("guest@example.com", PASSWORD, False),
    ],
)
def test_login_rejects_invalid_credentials_and_inactive_accounts(email, password, is_active):
    get_user_model().objects.create_user(
        "guest@example.com", password=PASSWORD, is_active=is_active
    )

    response = APIClient().post(LOGIN, {"email": email, "password": password}, format="json")

    assert response.status_code == 401
    assert "access" not in response.data
    assert "refresh" not in response.data
