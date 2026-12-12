from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

User = get_user_model()


class AccountApiTests(APITestCase):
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
