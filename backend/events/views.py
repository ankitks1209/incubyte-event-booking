from rest_framework.generics import CreateAPIView
from rest_framework.permissions import IsAdminUser

from .serializers import EventSerializer


class EventCollectionView(CreateAPIView):
    serializer_class = EventSerializer
    permission_classes = [IsAdminUser]
