import os
import secrets

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.utils.text import slugify
from google.auth.exceptions import TransportError
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import id_token
from rest_framework import generics, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.views import APIView

from .models import CandidateProfile
from .serializers import (
    CandidateProfileSerializer,
    CandidateResumeUploadSerializer,
    GoogleTokenSerializer,
    RegisterSerializer,
    UserSerializer,
)

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]


class CurrentUserView(generics.RetrieveAPIView):
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user


class CandidateProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = CandidateProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        profile, _ = CandidateProfile.objects.get_or_create(user=self.request.user)
        return profile


class CandidateResumeUploadView(generics.GenericAPIView):
    serializer_class = CandidateResumeUploadSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile, _ = CandidateProfile.objects.get_or_create(user=request.user)
        previous_name = profile.resume.name
        uploaded_resume = serializer.validated_data["resume"]
        profile.resume.save(uploaded_resume.name, uploaded_resume, save=True)
        if previous_name and previous_name != profile.resume.name:
            profile.resume.storage.delete(previous_name)
        return Response(CandidateProfileSerializer(profile).data)


class GoogleSignInView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = GoogleTokenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        client_id = os.environ.get("GOOGLE_OAUTH_CLIENT_ID")
        if not client_id:
            return Response(
                {"detail": "Google sign-in is not configured on this server."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        try:
            claims = id_token.verify_oauth2_token(
                serializer.validated_data["credential"],
                GoogleRequest(),
                audience=client_id,
            )
        except ValueError:
            return Response(
                {"detail": "The Google credential is invalid or expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except TransportError:
            return Response(
                {"detail": "Google sign-in is temporarily unavailable."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        email_claim = claims.get("email")
        if (
            not isinstance(email_claim, str)
            or not email_claim.strip()
            or claims.get("email_verified") is not True
        ):
            return Response(
                {"detail": "Google must provide a verified email address."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        email = email_claim.strip().lower()
        first_name = claims.get("given_name", "")
        last_name = claims.get("family_name", "")
        first_name = first_name[:150] if isinstance(first_name, str) else ""
        last_name = last_name[:150] if isinstance(last_name, str) else ""

        try:
            with transaction.atomic():
                user = User.objects.filter(email__iexact=email).first()
                if user is not None and user.is_staff:
                    return Response(
                        {"detail": "Use your administrator password to sign in."},
                        status=status.HTTP_403_FORBIDDEN,
                    )
                if user is None:
                    local_part = email.split("@", 1)[0]
                    base_username = slugify(local_part)[:120] or "google-user"
                    username = base_username
                    while User.objects.filter(username=username).exists():
                        username = f"{base_username[:110]}-{secrets.token_hex(4)}"
                    user = User.objects.create_user(
                        username=username,
                        email=email,
                        first_name=first_name,
                        last_name=last_name,
                    )
                    user.set_unusable_password()
                    user.save(update_fields=["password"])
        except IntegrityError:
            return Response(
                {"detail": "Unable to create the account. Please try again."},
                status=status.HTTP_409_CONFLICT,
            )

        if not user.is_active:
            return Response(
                {"detail": "This account is inactive. Contact an administrator."},
                status=status.HTTP_403_FORBIDDEN,
            )
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "refresh": str(refresh),
                "access": str(refresh.access_token),
                "user": UserSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )


class UserListView(generics.ListAPIView):
    serializer_class = UserSerializer
    permission_classes = [IsAdminUser]
    queryset = User.objects.select_related("candidate_profile").order_by("username")
