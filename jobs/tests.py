from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase

from .models import Job

User = get_user_model()


class JobApiTests(APITestCase):
    def tearDown(self):
        profile = self.user.candidate_profile
        if profile.resume:
            profile.resume.delete(save=False)
        super().tearDown()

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

    def test_job_listing_reports_eligibility_from_profile_and_job_criteria(self):
        self.active_job.minimum_education = "bachelors"
        self.active_job.minimum_passing_year = 2018
        self.active_job.required_skills = ["Python", "SQL"]
        self.active_job.minimum_experience_years = 2
        self.active_job.save()
        self.client.force_authenticate(self.user)

        response = self.client.get("/api/jobs/")
        self.assertFalse(response.data[0]["is_eligible"])

        profile = self.user.candidate_profile
        profile.phone_number = "555-0100"
        profile.location = "Bengaluru"
        profile.education_level = "bachelors"
        profile.field_of_study = "Computer Science"
        profile.institution = "Example University"
        profile.passing_year = 2022
        profile.skills = ["Python", "SQL"]
        profile.years_experience = 2
        profile.save()
        profile.resume.save(
            "candidate.pdf",
            SimpleUploadedFile("candidate.pdf", b"%PDF-1.7\nresume"),
            save=True,
        )

        response = self.client.get("/api/jobs/")
        self.assertTrue(response.data[0]["is_eligible"])
        self.assertEqual(response.data[0]["eligibility_reasons"], [])

        profile.skills = ["Python"]
        profile.save()
        response = self.client.get("/api/jobs/")
        self.assertFalse(response.data[0]["is_eligible"])
        self.assertIn("SQL", response.data[0]["eligibility_reasons"][0])

    def test_job_eligibility_year_range_must_be_ordered(self):
        self.client.force_authenticate(self.admin)
        response = self.client.post(
            "/api/jobs/",
            {
                "title": "Engineer",
                "company": "Example",
                "location": "Bengaluru",
                "minimum_passing_year": 2025,
                "maximum_passing_year": 2020,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("maximum_passing_year", response.data)
