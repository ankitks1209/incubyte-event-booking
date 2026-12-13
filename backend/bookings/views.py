from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.generics import ListAPIView, get_object_or_404
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from events.models import Event
from events.views import LockedEventView

from .models import Booking
from .serializers import BookingSerializer, BookTicketsSerializer


class EventBookView(LockedEventView):
    permission_classes = [IsAuthenticated]
    serializer_class = BookTicketsSerializer

    @transaction.atomic
    def post(self, request, pk):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tickets = serializer.validated_data["tickets"]

        event = self.get_locked_event(pk)
        if event.has_started(timezone.now()):
            return Response(
                {"detail": "This event has started."}, status=status.HTTP_409_CONFLICT
            )
        if tickets > event.available_seats:
            return Response(
                {"tickets": ["Not enough seats are available."]},
                status=status.HTTP_409_CONFLICT,
            )

        event.available_seats -= tickets
        event.save(update_fields=["available_seats", "updated_at"])
        booking = Booking.objects.create(
            user=request.user,
            event=event,
            ticket_count=tickets,
            total_price=event.ticket_price * tickets,
        )
        return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class MyBookingsView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = BookingSerializer

    def get_queryset(self):
        return (
            Booking.objects.filter(user=self.request.user)
            .select_related("event")
            .order_by("-booked_at", "-pk")
        )


class BookingCancelView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        owned = Booking.objects.filter(user=request.user)
        event_id = get_object_or_404(owned.values_list("event_id", flat=True), pk=pk)
        # Discover the event without locking the booking, then lock in event-first order.
        event = Event.objects.select_for_update().get(pk=event_id)
        booking = get_object_or_404(owned.select_for_update(), pk=pk)

        if booking.status == Booking.Status.CANCELLED:
            return Response(
                {"detail": "This booking is already cancelled."},
                status=status.HTTP_409_CONFLICT,
            )
        now = timezone.now()
        if event.has_started(now):
            return Response(
                {"detail": "This event has started."}, status=status.HTTP_409_CONFLICT
            )

        booking.status = Booking.Status.CANCELLED
        booking.cancelled_at = now
        booking.save(update_fields=["status", "cancelled_at"])
        event.available_seats += booking.ticket_count
        event.save(update_fields=["available_seats", "updated_at"])
        booking.event = event
        return Response(BookingSerializer(booking).data)
