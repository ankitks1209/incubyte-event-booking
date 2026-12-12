from django.urls import path

from accounts.views import LoginView, RegistrationView
from events.views import EventCollectionView


urlpatterns = [
    path("api/events", EventCollectionView.as_view(), name="event-collection"),
    path("api/auth/login", LoginView.as_view(), name="login"),
    path("api/auth/register", RegistrationView.as_view(), name="register"),
]
