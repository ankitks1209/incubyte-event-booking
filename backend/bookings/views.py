from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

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
        if event.starts_at <= timezone.now():
            return Response({"detail": "This event has started."}, status=status.HTTP_409_CONFLICT)
        if tickets > event.available_seats:
            return Response({"tickets": ["Not enough seats are available."]}, status=status.HTTP_409_CONFLICT)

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
        return Booking.objects.filter(user=self.request.user).select_related("event").order_by(
            "-booked_at", "-pk"
        )
