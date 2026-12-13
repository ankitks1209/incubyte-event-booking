from django.urls import path

from rest_framework_simplejwt.views import TokenRefreshView

from accounts.views import IdentityView, LoginView, RegistrationView
from bookings.views import BookingCancelView, EventBookView, MyBookingsView
from events.views import EventAddSeatsView, EventCollectionView, EventDetailView, EventSearchView


urlpatterns = [
    path("api/events", EventCollectionView.as_view(), name="event-collection"),
    path("api/events/<int:pk>", EventDetailView.as_view(), name="event-detail"),
    path("api/events/<int:pk>/add-seats", EventAddSeatsView.as_view(), name="event-add-seats"),
    path("api/events/<int:pk>/book", EventBookView.as_view(), name="event-book"),
    path("api/bookings/me", MyBookingsView.as_view(), name="my-bookings"),
    path("api/bookings/<int:pk>/cancel", BookingCancelView.as_view(), name="booking-cancel"),
    path("api/events/search", EventSearchView.as_view(), name="event-search"),
    path("api/auth/me", IdentityView.as_view(), name="identity"),
    path("api/auth/refresh", TokenRefreshView.as_view(), name="token-refresh"),
    path("api/auth/login", LoginView.as_view(), name="login"),
    path("api/auth/register", RegistrationView.as_view(), name="register"),
]
