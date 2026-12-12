from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.generics import ListAPIView, ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.permissions import IsAdminUser, IsAuthenticated

from rest_framework.response import Response
from rest_framework.views import APIView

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


class EventDetailView(RetrieveUpdateDestroyAPIView):
    serializer_class = EventUpdateSerializer
    permission_classes = [IsAdminUser]
    http_method_names = ["put", "delete", "options"]
    queryset = Event.objects.filter(is_deleted=False).select_for_update()

    @transaction.atomic
    def put(self, request, *args, **kwargs):
        return super().put(request, *args, **kwargs)


    @transaction.atomic
    def delete(self, request, *args, **kwargs):
        return super().delete(request, *args, **kwargs)

    def perform_destroy(self, instance):
        instance.is_deleted = True
        instance.save(update_fields=["is_deleted", "updated_at"])


class EventAddSeatsView(APIView):
    permission_classes = [IsAdminUser]

    @transaction.atomic
    def post(self, request, pk):
        event = get_object_or_404(Event.objects.select_for_update(), pk=pk, is_deleted=False)
        serializer = AddSeatsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        total = event.available_seats + serializer.validated_data["seats"]
        if total > MAX_EVENT_SEATS:
            return Response(
                {"seats": ["The resulting inventory exceeds the maximum."]},
                status=status.HTTP_409_CONFLICT,
            )

        event.available_seats = total
        event.save(update_fields=["available_seats", "updated_at"])
        return Response(EventSerializer(event).data)
