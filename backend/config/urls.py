from django.urls import path

from accounts.views import LoginView, RegistrationView


urlpatterns = [
    path("api/auth/login", LoginView.as_view(), name="login"),
    path("api/auth/register", RegistrationView.as_view(), name="register"),
]
