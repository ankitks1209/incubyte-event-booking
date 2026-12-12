from django.urls import path

from accounts.views import LoginView, RegistrationView
from events.views import EventCollectionView, EventDetailView, EventSearchView


urlpatterns = [
    path("api/events", EventCollectionView.as_view(), name="event-collection"),
    path("api/events/<int:pk>", EventDetailView.as_view(), name="event-detail"),
    path("api/events/search", EventSearchView.as_view(), name="event-search"),
    path("api/auth/login", LoginView.as_view(), name="login"),
    path("api/auth/register", RegistrationView.as_view(), name="register"),
]
