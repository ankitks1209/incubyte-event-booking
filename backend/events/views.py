from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework import status
from rest_framework.generics import (
    GenericAPIView,
    ListAPIView,
    ListCreateAPIView,
    get_object_or_404,
)
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response

from bookings.models import Booking

from .models import Event
from .serializers import (
    MAX_EVENT_SEATS,
    AddSeatsSerializer,
    EventSearchSerializer,
    EventSerializer,
    EventUpdateSerializer,
)


def upcoming_events():
    return Event.objects.filter(
        is_deleted=False, starts_at__gt=timezone.now()
    ).order_by("starts_at", "pk")


class EventCollectionView(ListCreateAPIView):
    serializer_class = EventSerializer

    def get_permissions(self):
        permission = IsAdminUser if self.request.method == "POST" else IsAuthenticated
        return [permission()]

    def get_queryset(self):
        return upcoming_events()


class EventSearchView(ListAPIView):
    serializer_class = EventSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        query = EventSearchSerializer(data=self.request.query_params)
        query.is_valid(raise_exception=True)
        lookups = {
            "name": "name__icontains",
            "venue": "venue__icontains",
            "category": "category__iexact",
            "date_from": "starts_at__date__gte",
            "date_to": "starts_at__date__lte",
            "price_min": "ticket_price__gte",
            "price_max": "ticket_price__lte",
        }
        return upcoming_events().filter(
            **{lookups[field]: value for field, value in query.validated_data.items()}
        )


class LockedEventView(GenericAPIView):
    permission_classes = [IsAdminUser]
    queryset = Event.objects.filter(is_deleted=False)

    def get_locked_event(self, pk):
        event = get_object_or_404(self.get_queryset().select_for_update(), pk=pk)
        self.check_object_permissions(self.request, event)
        return event


class EventDetailView(LockedEventView):
    serializer_class = EventUpdateSerializer

    @transaction.atomic
    def put(self, request, pk):
        event = self.get_locked_event(pk)
        serializer = self.get_serializer(event, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    @transaction.atomic
    def delete(self, request, pk):
        event = self.get_locked_event(pk)
        if event.bookings.filter(status=Booking.Status.CONFIRMED).exists():
            return Response(
                {"detail": "This event has confirmed bookings."},
                status=status.HTTP_409_CONFLICT,
            )
        event.is_deleted = True
        event.save(update_fields=["is_deleted", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class EventAddSeatsView(LockedEventView):
    serializer_class = AddSeatsSerializer

    @transaction.atomic
    def post(self, request, pk):
        event = self.get_locked_event(pk)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        total = event.available_seats + serializer.validated_data["seats"]
        # Confirmed tickets may return to inventory when their bookings are cancelled.
        reserved = event.bookings.filter(status=Booking.Status.CONFIRMED).aggregate(
            seats=Sum("ticket_count", default=0)
        )["seats"]
        if total + reserved > MAX_EVENT_SEATS:
            return Response(
                {"seats": ["The resulting inventory exceeds the maximum."]},
                status=status.HTTP_409_CONFLICT,
            )

        event.available_seats = total
        event.save(update_fields=["available_seats", "updated_at"])
        return Response(EventSerializer(event).data)
