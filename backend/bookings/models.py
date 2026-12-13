from django.conf import settings
from django.db import models


class Booking(models.Model):
    class Status(models.TextChoices):
        CONFIRMED = "confirmed", "Confirmed"
        CANCELLED = "cancelled", "Cancelled"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    event = models.ForeignKey(
        "events.Event", on_delete=models.PROTECT, related_name="bookings"
    )
    ticket_count = models.PositiveIntegerField()
    total_price = models.DecimalField(max_digits=22, decimal_places=2)
    booked_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=9, choices=Status, default=Status.CONFIRMED)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = (
            models.CheckConstraint(
                condition=models.Q(ticket_count__gt=0),
                name="bookings_ticket_count_positive",
            ),
            models.CheckConstraint(
                condition=models.Q(total_price__gte=0),
                name="bookings_total_price_nonnegative",
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(status="confirmed", cancelled_at__isnull=True)
                    | models.Q(status="cancelled", cancelled_at__isnull=False)
                ),
                name="bookings_status_matches_cancellation",
            ),
        )
