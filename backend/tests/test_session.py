from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken


@pytest.mark.parametrize("path", ["/api/auth/me", "/api/auth/refresh"])
def test_session_routes_require_credentials(path):
    client = APIClient()
    if path.endswith("/me"):
        assert client.get(path).status_code == 401
    else:
        assert client.post(path, {}, format="json").status_code == 400


@pytest.mark.django_db
@pytest.mark.parametrize(("is_staff", "is_superuser"), [(False, False), (True, False), (True, True)])
def test_identity_returns_current_database_role(is_staff, is_superuser):
    user = get_user_model().objects.create_user(
        "identity@example.com", is_staff=not is_staff, is_superuser=not is_superuser
    )
    token = AccessToken.for_user(user)
    user.is_staff = is_staff
    user.is_superuser = is_superuser
    user.save(update_fields=["is_staff", "is_superuser"])

    response = APIClient().get("/api/auth/me", HTTP_AUTHORIZATION=f"Bearer {token}")

    assert response.status_code == 200
    assert response.json() == {"email": user.email, "is_staff": is_staff, "is_superuser": is_superuser}


@pytest.mark.django_db
@pytest.mark.parametrize("expired,inactive", [(False, False), (True, False), (False, True)])
def test_refresh_issues_access_only_for_valid_active_session(expired, inactive):
    user = get_user_model().objects.create_user("refresh@example.com")
    token = RefreshToken.for_user(user)
    if expired:
        token.set_exp(lifetime=timedelta(seconds=-1))
    if inactive:
        user.is_active = False
        user.save(update_fields=["is_active"])

    response = APIClient().post("/api/auth/refresh", {"refresh": str(token)}, format="json")

    if expired or inactive:
        assert response.status_code == 401
    else:
        assert response.status_code == 200
        assert set(response.json()) == {"access"}
        assert AccessToken(response.json()["access"])["user_id"] == str(user.pk)
