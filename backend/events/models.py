from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models
from django.db.models.functions import Upper


class Event(models.Model):
    event_code = models.CharField(max_length=100)
    name = models.CharField(max_length=255)
    venue = models.CharField(max_length=255)
    category = models.CharField(max_length=100)
    starts_at = models.DateTimeField()
    ticket_price = models.DecimalField(
        max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal("0.00"))]
    )
    available_seats = models.PositiveIntegerField()
    is_deleted = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = (
            models.UniqueConstraint(fields=("event_code",), name="events_event_code_unique"),
            models.CheckConstraint(
                condition=models.Q(event_code=Upper("event_code"), event_code__regex=r"^\S(?:.*\S)?$"),
                name="events_event_code_canonical",
            ),
            models.CheckConstraint(
                condition=models.Q(ticket_price__gte=Decimal("0.00")),
                name="events_ticket_price_nonnegative",
            ),
        )

    def has_started(self, at):
        return self.starts_at <= at

    @staticmethod
    def normalize_code(code):
        return code.strip().upper()

    def save(self, *args, **kwargs):
        self.event_code = self.normalize_code(self.event_code)
        return super().save(*args, **kwargs)
