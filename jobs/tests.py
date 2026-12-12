from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import Job

User = get_user_model()


class JobApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="seeker",
            password="Secure-Test-Password-8",
        )
        self.admin = User.objects.create_user(
            username="admin",
            password="Secure-Test-Password-8",
            is_staff=True,
        )
        self.active_job = Job.objects.create(
            title="Software Engineer",
            company="Example Technologies",
            location="Bengaluru",
            job_type=Job.JobType.FULL_TIME,
        )
        self.inactive_job = Job.objects.create(
            title="Archived Engineer",
            company="Example Technologies",
            location="Bengaluru",
            is_active=False,
        )

    def test_public_job_list_only_shows_active_and_supports_search(self):
        response = self.client.get("/api/jobs/?search=software")

        self.assertEqual(response.status_code, 200)
        self.assertEqual([job["id"] for job in response.data], [self.active_job.id])

    def test_only_admins_can_create_and_manage_jobs(self):
        payload = {
            "title": "Product Designer",
            "company": "Example Technologies",
            "location": "Bengaluru",
        }

        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.post("/api/jobs/", payload).status_code, 403)

        self.client.force_authenticate(self.admin)
        response = self.client.post("/api/jobs/", payload)
        self.assertEqual(response.status_code, 201)
        self.assertTrue(Job.objects.filter(title="Product Designer").exists())

    def test_admin_can_see_inactive_jobs_and_job_seekers_cannot(self):
        self.client.force_authenticate(self.user)
        response = self.client.get("/api/jobs/")
        self.assertEqual(len(response.data), 1)

        self.client.force_authenticate(self.admin)
        response = self.client.get("/api/jobs/")
        self.assertEqual(len(response.data), 2)
