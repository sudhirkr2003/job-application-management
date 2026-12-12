from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import JobApplicationViewSet

router = DefaultRouter()
router.register("applications", JobApplicationViewSet, basename="applications")

urlpatterns = [
    path("", include(router.urls)),
]
