from rest_framework import serializers

from events.models import Event
from events.serializers import MAX_EVENT_SEATS, StrictIntegerField

from .models import Booking


class BookTicketsSerializer(serializers.Serializer):
    tickets = StrictIntegerField(min_value=1, max_value=MAX_EVENT_SEATS)

    def validate(self, attrs):
        unexpected = self.initial_data.keys() - self.fields.keys()
        if unexpected:
            raise serializers.ValidationError(
                {key: "Unexpected field." for key in unexpected}
            )
        return attrs


class BookedEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ("id", "event_code", "name", "starts_at")


class BookingSerializer(serializers.ModelSerializer):
    event = BookedEventSerializer(read_only=True)

    class Meta:
        model = Booking
        fields = (
            "id",
            "event",
            "ticket_count",
            "total_price",
            "booked_at",
            "status",
            "cancelled_at",
        )
        read_only_fields = fields
