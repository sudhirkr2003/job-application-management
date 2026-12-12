
from django.urls import path
from .views import (
    CandidateResumeUploadView,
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
    path(
        "profile/resume/",
        CandidateResumeUploadView.as_view(),
        name="candidate-resume-upload",
    ),
    path("users/", UserListView.as_view(), name="user-list"),
]
