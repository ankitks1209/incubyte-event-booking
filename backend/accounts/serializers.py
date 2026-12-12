from django.contrib.auth import get_user_model
from rest_framework import serializers


class RegistrationSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def create(self, validated_data):
        return get_user_model().objects.create_user(**validated_data)
