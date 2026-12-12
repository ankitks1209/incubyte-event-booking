from decimal import Decimal


import re

from django.db import IntegrityError, transaction
from psycopg.errors import UniqueViolation
from rest_framework import serializers

from .models import Event


MAX_EVENT_SEATS = 2_147_483_647


class StrictIntegerField(serializers.IntegerField):
    def to_internal_value(self, data):
        if type(data) is not int:
            self.fail("invalid")
        return super().to_internal_value(data)


class EventSerializer(serializers.ModelSerializer):
    available_seats = StrictIntegerField(min_value=0, max_value=MAX_EVENT_SEATS)

    class Meta:
        model = Event
        fields = (
            "id", "event_code", "name", "venue", "category", "starts_at",
            "ticket_price", "available_seats",
        )

    def validate_event_code(self, value):
        code = Event.normalize_code(value)
        if len(code) > 100 or not re.fullmatch(r"\S(?:.*\S)?", code):
            raise serializers.ValidationError("Enter a valid event code of at most 100 characters.")
        return code

    def validate(self, attrs):
        writable = {name for name, field in self.fields.items() if not field.read_only}
        unexpected = self.initial_data.keys() - writable
        if unexpected:
            raise serializers.ValidationError({key: "Unexpected field." for key in unexpected})
        return attrs

    def save(self, **kwargs):
        try:
            with transaction.atomic():
                return super().save(**kwargs)
        except IntegrityError as exc:
            cause = exc.__cause__
            if isinstance(cause, UniqueViolation) and cause.diag.constraint_name == "events_event_code_unique":
                raise serializers.ValidationError({"event_code": "This event code already exists."}) from exc
            raise


class EventUpdateSerializer(EventSerializer):
    available_seats = serializers.IntegerField(read_only=True)


class EventSearchSerializer(serializers.Serializer):
    name = serializers.CharField(required=False, max_length=255)
    venue = serializers.CharField(required=False, max_length=255)
    category = serializers.CharField(required=False, max_length=100)
    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)
    price_min = serializers.DecimalField(
        required=False, max_digits=12, decimal_places=2, min_value=Decimal("0.00")
    )
    price_max = serializers.DecimalField(
        required=False, max_digits=12, decimal_places=2, min_value=Decimal("0.00")
    )

    def validate(self, attrs):
        errors = {}
        for lower, upper in (("date_from", "date_to"), ("price_min", "price_max")):
            if lower in attrs and upper in attrs and attrs[lower] > attrs[upper]:
                errors[upper] = f"Must be greater than or equal to {lower}."
        if errors:
            raise serializers.ValidationError(errors)
        return attrs


class AddSeatsSerializer(serializers.Serializer):
    seats = StrictIntegerField(min_value=1, max_value=MAX_EVENT_SEATS)
