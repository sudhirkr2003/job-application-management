from rest_framework import viewsets
from rest_framework.permissions import IsAdminUser, IsAuthenticated

from .models import JobApplication
from .permissions import IsJobSeeker
from .serializers import ApplicationStatusSerializer, JobApplicationSerializer


class JobApplicationViewSet(viewsets.ModelViewSet):
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_serializer_class(self):
        if self.action in ("update", "partial_update"):
            return ApplicationStatusSerializer
        return JobApplicationSerializer

    def get_permissions(self):
        if self.action in ("update", "partial_update"):
            return [IsAdminUser()]
        if self.action == "create":
            return [IsJobSeeker()]
        return [IsAuthenticated()]

    def get_queryset(self):
        queryset = JobApplication.objects.select_related("job", "user")
        if self.request.user.is_staff:
            return queryset.all()
        return queryset.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
