from django.utils import timezone
from rest_framework.generics import ListCreateAPIView
from rest_framework.permissions import IsAdminUser, IsAuthenticated

from .models import Event
from .serializers import EventSerializer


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
