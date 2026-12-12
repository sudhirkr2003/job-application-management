
from django.urls import path
from .views import (
    CandidateProfileView,
    CurrentUserView,
    GoogleSignInView,
    RegisterView,
    UserListView,
)

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("google/", GoogleSignInView.as_view(), name="google-sign-in"),
    path("me/", CurrentUserView.as_view(), name="current-user"),
    path("profile/", CandidateProfileView.as_view(), name="candidate-profile"),
    path("users/", UserListView.as_view(), name="user-list"),
]
