import os
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase

from .models import CandidateProfile

User = get_user_model()


class AccountApiTests(APITestCase):
    def tearDown(self):
        for profile in CandidateProfile.objects.all():
            if profile.resume:
                profile.resume.delete(save=False)
        super().tearDown()

    def test_registration_creates_a_normal_user_and_never_accepts_staff_role(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "username": "new-seeker",
                "email": "seeker@example.com",
                "password": "Secure-Test-Password-8",
                "is_staff": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        user = User.objects.get(username="new-seeker")
        self.assertFalse(user.is_staff)
        self.assertNotIn("password", response.data)
        self.assertTrue(CandidateProfile.objects.filter(user=user).exists())

    def test_registration_rejects_duplicate_email_case_insensitively(self):
        User.objects.create_user(
            username="existing",
            email="seeker@example.com",
            password="Secure-Test-Password-8",
        )

        response = self.client.post(
            "/api/auth/register/",
            {
                "username": "another",
                "email": "SEEKER@example.com",
                "password": "Secure-Test-Password-8",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_token_login_and_me_endpoint_return_authenticated_profile(self):
        User.objects.create_user(
            username="seeker",
            email="seeker@example.com",
            password="Secure-Test-Password-8",
        )

        response = self.client.post(
            "/api/auth/token/",
            {"username": "seeker", "password": "Secure-Test-Password-8"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {response.data['access']}"
        )
        profile = self.client.get("/api/auth/me/")

        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.data["username"], "seeker")
        self.assertFalse(profile.data["is_staff"])
        self.assertIn("missing_required_fields", profile.data["candidate_profile"])

    def test_candidate_profile_requires_education_and_normalizes_skills(self):
        user = User.objects.create_user(
            username="seeker",
            password="Secure-Test-Password-8",
        )
        self.client.force_authenticate(user)

        response = self.client.patch(
            "/api/auth/profile/",
            {
                "phone_number": "555-0100",
                "location": "Bengaluru",
                "education_level": "bachelors",
                "field_of_study": "Computer Science",
                "institution": "Example University",
                "passing_year": 2022,
                "skills": ["Python", " python ", "SQL"],
                "years_experience": 2,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["skills"], ["Python", "SQL"])
        self.assertEqual(response.data["missing_required_fields"], ["resume"])

    def test_candidate_resume_upload_is_private_validated_and_required(self):
        user = User.objects.create_user(
            username="seeker",
            password="Secure-Test-Password-8",
        )
        self.assertEqual(
            self.client.post(
                "/api/auth/profile/resume/",
                {"resume": SimpleUploadedFile("resume.pdf", b"%PDF-1.7\ncontent")},
                format="multipart",
            ).status_code,
            401,
        )
        self.client.force_authenticate(user)

        invalid = self.client.post(
            "/api/auth/profile/resume/",
            {"resume": SimpleUploadedFile("resume.pdf", b"not a PDF")},
            format="multipart",
        )
        self.assertEqual(invalid.status_code, 400)

        uploaded = self.client.post(
            "/api/auth/profile/resume/",
            {"resume": SimpleUploadedFile("candidate.pdf", b"%PDF-1.7\nresume")},
            format="multipart",
        )
        self.assertEqual(uploaded.status_code, 200)
        self.assertTrue(uploaded.data["has_resume"])
        self.assertEqual(uploaded.data["resume_filename"], "candidate.pdf")
        self.assertNotIn("resume", uploaded.data)
        self.assertNotIn("resume", uploaded.data["missing_required_fields"])

    @patch("accounts.views.id_token.verify_oauth2_token")
    def test_google_sign_in_creates_normal_account_from_verified_identity(
        self,
        verify_token,
    ):
        verify_token.return_value = {
            "email": "google.seeker@example.com",
            "email_verified": True,
            "given_name": "Google",
            "family_name": "Seeker",
        }
        with patch.dict(os.environ, {"GOOGLE_OAUTH_CLIENT_ID": "test-client-id"}):
            response = self.client.post(
                "/api/auth/google/",
                {"credential": "valid-google-id-token"},
                format="json",
            )

        self.assertEqual(response.status_code, 200)
        user = User.objects.get(email="google.seeker@example.com")
        self.assertFalse(user.is_staff)
        self.assertFalse(user.has_usable_password())
        self.assertEqual(response.data["user"]["first_name"], "Google")
        self.assertTrue(CandidateProfile.objects.filter(user=user).exists())

    @patch("accounts.views.id_token.verify_oauth2_token")
    def test_google_sign_in_rejects_unverified_email(
        self,
        verify_token,
    ):
        verify_token.return_value = {
            "email": "unverified@example.com",
            "email_verified": False,
        }
        with patch.dict(os.environ, {"GOOGLE_OAUTH_CLIENT_ID": "test-client-id"}):
            response = self.client.post(
                "/api/auth/google/",
                {"credential": "validly-signed-unverified-email"},
                format="json",
            )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.filter(email="unverified@example.com").exists())

    def test_user_listing_is_admin_only(self):
        response = self.client.get("/api/auth/users/")
        self.assertEqual(response.status_code, 401)

        user = User.objects.create_user(
            username="seeker",
            password="Secure-Test-Password-8",
        )
        self.client.force_authenticate(user)
        self.assertEqual(self.client.get("/api/auth/users/").status_code, 403)

        admin = User.objects.create_user(
            username="admin",
            password="Secure-Test-Password-8",
            is_staff=True,
        )
        self.client.force_authenticate(admin)
        response = self.client.get("/api/auth/users/")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(any(row["username"] == "seeker" for row in response.data))
