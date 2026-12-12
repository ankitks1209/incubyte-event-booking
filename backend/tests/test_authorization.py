from datetime import timedelta
from io import StringIO

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command, get_commands
from django.core.management.base import CommandError
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.test import APIRequestFactory
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import AccessToken


ADMIN_EMAIL = "operator@example.com"
ADMIN_PASSWORD = "Operator-passphrase-72!"


class StaffOnlyView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        return Response({"email": request.user.email})


def test_django_exposes_the_createadmin_command():
    assert get_commands().get("createadmin") == "accounts"


@pytest.mark.django_db
def test_createadmin_provisions_staff_and_preserves_existing_accounts(monkeypatch):
    monkeypatch.setattr("getpass.getpass", lambda prompt: ADMIN_PASSWORD)
    output = StringIO()
    call_command("createadmin", "  Operator@Example.com  ", stdout=output)

    users = get_user_model().objects
    admin = users.get(email=ADMIN_EMAIL)
    assert admin.is_staff
    assert not admin.is_superuser
    assert admin.check_password(ADMIN_PASSWORD)
    assert ADMIN_PASSWORD not in output.getvalue()

    existing = users.create_user("customer@example.com", password=ADMIN_PASSWORD)
    with pytest.raises(CommandError):
        call_command("createadmin", "CUSTOMER@example.com", stdout=output)
    existing.refresh_from_db()
    assert not existing.is_staff


@pytest.mark.django_db
def test_createadmin_rejects_a_weak_password(monkeypatch):
    monkeypatch.setattr("getpass.getpass", lambda prompt: "password")

    with pytest.raises(CommandError):
        call_command("createadmin", ADMIN_EMAIL, stdout=StringIO())

    assert not get_user_model().objects.exists()


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("credential", "status"),
    [("missing", 401), ("invalid", 401), ("expired", 401), ("customer", 403), ("staff", 200)],
)
def test_staff_permission_checks_real_jwt_identity(credential, status):
    headers = {}
    if credential == "invalid":
        headers["HTTP_AUTHORIZATION"] = "Bearer invalid-token"
    elif credential != "missing":
        user = get_user_model().objects.create_user(
            ADMIN_EMAIL, password=ADMIN_PASSWORD, is_staff=credential == "staff"
        )
        token = AccessToken.for_user(user)
        if credential == "expired":
            token.set_exp(from_time=token.current_time - timedelta(hours=1))
        headers["HTTP_AUTHORIZATION"] = f"Bearer {token}"

    request = APIRequestFactory().get("/", **headers)
    response = StaffOnlyView.as_view()(request)

    assert response.status_code == status
    if status == 200:
        assert response.data == {"email": ADMIN_EMAIL}
