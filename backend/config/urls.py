from django.urls import path

from accounts.views import RegistrationView


urlpatterns = [
    path("api/auth/register", RegistrationView.as_view(), name="register"),
]
