from datetime import timedelta

import pytest
from django.contrib.auth import authenticate, get_user_model
from django.db import IntegrityError, connection, transaction
from rest_framework.response import Response
from rest_framework.test import APIRequestFactory
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import AccessToken


pytestmark = pytest.mark.django_db


class AuthenticatedView(APIView):
    def get(self, request):
        return Response({"user_id": request.user.pk})


@pytest.fixture
def user():
    return get_user_model().objects.create_user(
        email="  Ankit@Example.com  ", password="fixture-password-only"
    )


def jwt_response(token):
    request = APIRequestFactory().get("/", HTTP_AUTHORIZATION=f"Bearer {token}")
    return AuthenticatedView.as_view()(request)


def test_email_identity_and_password_authentication(user):
    with connection.cursor() as cursor:
        cursor.execute("SELECT current_database(), current_user")
        database_name, role = cursor.fetchone()
    assert database_name == connection.settings_dict["TEST"]["NAME"]
    assert database_name.startswith("test_event_booking_")
    assert role == "booking_test_runner"
    assert user.email == "ankit@example.com"
    assert user.USERNAME_FIELD == "email"
    assert user.password != "fixture-password-only"
    assert authenticate(email="  ANKIT@example.COM ", password="fixture-password-only") == user
    assert authenticate(email=user.email, password="wrong") is None


def test_database_prevents_duplicate_or_noncanonical_email(user):
    users = get_user_model().objects
    with pytest.raises(IntegrityError), transaction.atomic():
        users.create_user(email="ANKIT@example.com")
    with pytest.raises(IntegrityError), transaction.atomic():
        users.filter(pk=user.pk).update(email="ANKIT@example.com")


def test_valid_jwt_authenticates_the_expected_user(user):
    response = jwt_response(AccessToken.for_user(user))
    assert response.status_code == 200
    assert response.data == {"user_id": user.pk}


def test_jwt_with_invalid_signature_is_rejected(user):
    header, payload, signature = str(AccessToken.for_user(user)).split(".")
    wrong_first_character = "A" if signature[0] != "A" else "B"
    response = jwt_response(f"{header}.{payload}.{wrong_first_character}{signature[1:]}")
    assert response.status_code == 401


def test_expired_jwt_is_rejected(user):
    token = AccessToken.for_user(user)
    token.set_exp(
        from_time=token.current_time - timedelta(minutes=1),
        lifetime=timedelta(seconds=1),
    )
    response = jwt_response(token)
    assert response.status_code == 401
