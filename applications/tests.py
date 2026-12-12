from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from jobs.models import Job

from .models import JobApplication

User = get_user_model()


class JobApplicationApiTests(APITestCase):
    def setUp(self):
        self.seeker = User.objects.create_user(
            username="seeker",
            password="Secure-Test-Password-8",
        )
        self.other_seeker = User.objects.create_user(
            username="other",
            password="Secure-Test-Password-8",
        )
        self.admin = User.objects.create_user(
            username="admin",
            password="Secure-Test-Password-8",
            is_staff=True,
        )
        self.job = Job.objects.create(
            title="Software Engineer",
            company="Example Technologies",
            location="Bengaluru",
        )

    def test_apply_now_creates_for_authenticated_user_and_blocks_duplicates(self):
        self.client.force_authenticate(self.seeker)
        first_response = self.client.post(
            "/api/applications/",
            {"job_id": self.job.id},
            format="json",
        )

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(first_response.data["status"], "Applied")
        self.assertEqual(first_response.data["job"]["id"], self.job.id)
        self.assertEqual(JobApplication.objects.count(), 1)

        duplicate_response = self.client.post(
            "/api/applications/",
            {"job_id": self.job.id},
            format="json",
        )
        self.assertEqual(duplicate_response.status_code, 400)

        self.client.force_authenticate(self.other_seeker)
        other_user_response = self.client.post(
            "/api/applications/",
            {"job_id": self.job.id},
            format="json",
        )
        self.assertEqual(other_user_response.status_code, 201)

        inactive_job = Job.objects.create(
            title="Inactive Engineer",
            company="Example Technologies",
            location="Bengaluru",
            is_active=False,
        )
        inactive_response = self.client.post(
            "/api/applications/",
            {"job_id": inactive_job.id},
            format="json",
        )
        self.assertEqual(inactive_response.status_code, 400)

    def test_deleting_job_preserves_application_history(self):
        application = JobApplication.objects.create(
            user=self.seeker,
            job=self.job,
        )

        self.job.delete()

        application.refresh_from_db()
        self.assertIsNone(application.job)
        self.client.force_authenticate(self.seeker)
        response = self.client.get("/api/applications/")
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data[0]["job"])

    def test_applications_are_scoped_to_owner_but_admin_can_view_all(self):
        JobApplication.objects.create(user=self.seeker, job=self.job)
        second_job = Job.objects.create(
            title="QA Engineer",
            company="Other Technologies",
            location="Pune",
        )
        JobApplication.objects.create(user=self.other_seeker, job=second_job)

        self.client.force_authenticate(self.seeker)
        response = self.client.get("/api/applications/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["username"], "seeker")

        self.client.force_authenticate(self.admin)
        response = self.client.get("/api/applications/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 2)

    def test_only_admin_can_change_status_and_only_status_is_editable(self):
        application = JobApplication.objects.create(
            user=self.seeker,
            job=self.job,
        )

        self.client.force_authenticate(self.seeker)
        self.assertEqual(
            self.client.patch(
                f"/api/applications/{application.id}/",
                {"status": "Shortlisted"},
                format="json",
            ).status_code,
            403,
        )

        self.client.force_authenticate(self.admin)
        response = self.client.patch(
            f"/api/applications/{application.id}/",
            {"status": "Interview", "job_id": self.job.id},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

        response = self.client.patch(
            f"/api/applications/{application.id}/",
            {"status": "Shortlisted"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        application.refresh_from_db()
        self.assertEqual(application.status, "Shortlisted")

    def test_admin_cannot_apply_and_job_seekers_cannot_edit_or_delete_applications(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(
            self.client.post(
                "/api/applications/",
                {"job_id": self.job.id},
                format="json",
            ).status_code,
            403,
        )

        application = JobApplication.objects.create(
            user=self.seeker,
            job=self.job,
        )
        self.client.force_authenticate(self.seeker)
        self.assertEqual(
            self.client.patch(
                f"/api/applications/{application.id}/",
                {"status": "Rejected"},
                format="json",
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(f"/api/applications/{application.id}/").status_code,
            405,
        )
