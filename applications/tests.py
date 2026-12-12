from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase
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
        for candidate in (self.seeker, self.other_seeker):
            profile = candidate.candidate_profile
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
                f"{candidate.username}.pdf",
                SimpleUploadedFile(
                    f"{candidate.username}.pdf",
                    b"%PDF-1.7\ncandidate resume",
                ),
                save=True,
            )

    def tearDown(self):
        for application in JobApplication.objects.all():
            if application.resume:
                application.resume.delete(save=False)
        for candidate in (self.seeker, self.other_seeker, self.admin):
            profile = candidate.candidate_profile
            if profile.resume:
                profile.resume.delete(save=False)
        super().tearDown()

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
        self.assertEqual(
            first_response.data["candidate_snapshot"]["institution"],
            "Example University",
        )
        self.assertTrue(first_response.data["resume_available"])
        self.assertEqual(
            first_response.data["candidate_snapshot"]["resume_name"],
            "seeker.pdf",
        )
        self.assertEqual(first_response.data["history"][0]["status"], "Applied")
        self.assertEqual(JobApplication.objects.count(), 1)

        owner_resume = self.client.get(
            f"/api/applications/{first_response.data['id']}/resume/"
        )
        self.assertEqual(owner_resume.status_code, 200)
        try:
            resume_content = b"".join(owner_resume.streaming_content)
        finally:
            owner_resume.close()
        self.assertEqual(resume_content, b"%PDF-1.7\ncandidate resume")
        self.assertEqual(owner_resume["Cache-Control"], "private, no-store")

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
        self.assertEqual(application.history.count(), 1)

    def test_application_requires_eligibility_and_tracks_interview_and_offer(self):
        self.job.minimum_education = "masters"
        self.job.required_skills = ["Python"]
        self.job.save()
        self.client.force_authenticate(self.seeker)

        rejected = self.client.post(
            "/api/applications/",
            {"job_id": self.job.id},
            format="json",
        )
        self.assertEqual(rejected.status_code, 400)
        self.assertIn("eligibility", rejected.data)

        self.job.minimum_education = "bachelors"
        self.job.save()
        created = self.client.post(
            "/api/applications/",
            {"job_id": self.job.id},
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        application_id = created.data["id"]

        self.client.force_authenticate(self.admin)
        interview = self.client.patch(
            f"/api/applications/{application_id}/",
            {
                "status": "Interview Scheduled",
                "interview_at": "2026-12-20T14:00:00Z",
                "interview_mode": "virtual",
                "meeting_url": "https://meet.example.com/interview",
                "interview_details": "Video interview",
                "note": "The candidate passed initial screening.",
            },
            format="json",
        )
        self.assertEqual(interview.status_code, 200)
        application = JobApplication.objects.get(pk=application_id)
        self.assertEqual(application.interview_details, "Video interview")
        self.assertEqual(application.interview_mode, "virtual")
        self.assertEqual(
            application.meeting_url,
            "https://meet.example.com/interview",
        )
        self.assertEqual(application.history.count(), 2)
        self.assertEqual(
            application.history.order_by("created_at", "id").last().note,
            "The candidate passed initial screening.",
        )

        offer = self.client.patch(
            f"/api/applications/{application_id}/",
            {"status": "Offer Extended"},
            format="json",
        )
        self.assertEqual(offer.status_code, 400)
        self.assertIn("offer_letter_text", offer.data)

        offer = self.client.patch(
            f"/api/applications/{application_id}/",
            {
                "status": "Offer Extended",
                "offer_letter_text": "We are pleased to offer you the role.",
            },
            format="json",
        )
        self.assertEqual(offer.status_code, 200)
        self.client.force_authenticate(self.seeker)
        detail = self.client.get(f"/api/applications/{application_id}/")
        self.assertEqual(
            detail.data["offer_letter_text"],
            "We are pleased to offer you the role.",
        )

    def test_application_requires_completed_candidate_profile(self):
        profile = self.seeker.candidate_profile
        profile.skills = []
        profile.save()
        self.client.force_authenticate(self.seeker)

        response = self.client.post(
            "/api/applications/",
            {"job_id": self.job.id},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("missing_profile_fields", response.data)

    def test_resume_download_is_scoped_to_application_owner_or_admin(self):
        self.client.force_authenticate(self.seeker)
        created = self.client.post(
            "/api/applications/",
            {"job_id": self.job.id},
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        resume_url = f"/api/applications/{created.data['id']}/resume/"

        self.client.force_authenticate(self.other_seeker)
        self.assertEqual(self.client.get(resume_url).status_code, 404)

        self.client.force_authenticate(self.admin)
        admin_resume = self.client.get(resume_url)
        self.assertEqual(admin_resume.status_code, 200)
        admin_resume.close()

    def test_application_supports_two_interview_rounds(self):
        application = JobApplication.objects.create(
            user=self.seeker,
            job=self.job,
        )
        self.client.force_authenticate(self.admin)

        first_round = self.client.patch(
            f"/api/applications/{application.id}/",
            {
                "status": "Round 1 Scheduled",
                "interview_at": "2026-12-20T14:00:00Z",
                "interview_mode": "virtual",
                "meeting_url": "https://meet.example.com/round-one",
                "interview_details": "Technical screening",
            },
            format="json",
        )
        self.assertEqual(first_round.status_code, 200)
        self.assertEqual(first_round.data["status"], "Round 1 Scheduled")
        self.assertEqual(first_round.data["meeting_url"], "https://meet.example.com/round-one")

        self.client.force_authenticate(self.seeker)
        candidate_applications = self.client.get("/api/applications/")
        self.assertEqual(candidate_applications.status_code, 200)
        self.assertEqual(
            candidate_applications.data[0]["meeting_url"],
            "https://meet.example.com/round-one",
        )
        self.client.force_authenticate(self.admin)

        second_round = self.client.patch(
            f"/api/applications/{application.id}/",
            {
                "status": "Round 2 Scheduled",
                "interview_at": "2026-12-22T14:00:00Z",
                "interview_mode": "in_person",
                "interview_address": "100 Main Street, Bengaluru",
            },
            format="json",
        )
        self.assertEqual(second_round.status_code, 200)
        self.assertEqual(second_round.data["status"], "Round 2 Scheduled")
        self.assertEqual(second_round.data["interview_mode"], "in_person")
        self.assertEqual(second_round.data["interview_address"], "100 Main Street, Bengaluru")
        self.assertEqual(second_round.data["meeting_url"], "")

        self.client.force_authenticate(self.seeker)
        candidate_applications = self.client.get("/api/applications/")
        self.assertEqual(candidate_applications.status_code, 200)
        self.assertEqual(
            candidate_applications.data[0]["interview_address"],
            "100 Main Street, Bengaluru",
        )
        self.client.force_authenticate(self.admin)

        completed_round = self.client.patch(
            f"/api/applications/{application.id}/",
            {"status": "Round 2 Completed"},
            format="json",
        )
        self.assertEqual(completed_round.status_code, 200)
        self.assertEqual(completed_round.data["status"], "Round 2 Completed")

    def test_scheduled_round_requires_mode_and_matching_location(self):
        application = JobApplication.objects.create(
            user=self.seeker,
            job=self.job,
        )
        self.client.force_authenticate(self.admin)
        url = f"/api/applications/{application.id}/"
        schedule = {
            "status": "Round 1 Scheduled",
            "interview_at": "2026-12-20T14:00:00Z",
        }

        missing_mode = self.client.patch(url, schedule, format="json")
        self.assertEqual(missing_mode.status_code, 400)
        self.assertIn("interview_mode", missing_mode.data)

        missing_url = self.client.patch(
            url,
            {**schedule, "interview_mode": "virtual"},
            format="json",
        )
        self.assertEqual(missing_url.status_code, 400)
        self.assertIn("meeting_url", missing_url.data)

        missing_address = self.client.patch(
            url,
            {**schedule, "interview_mode": "in_person"},
            format="json",
        )
        self.assertEqual(missing_address.status_code, 400)
        self.assertIn("interview_address", missing_address.data)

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


class ApplicationHistoryMigrationTests(TransactionTestCase):
    migrate_from = [
        ("applications", "0002_jobapplication_job_relationship"),
        ("jobs", "0003_job_model_and_application_state"),
    ]
    migrate_to = [
        ("applications", "0003_jobapplication_candidate_snapshot_and_more"),
        ("jobs", "0004_job_eligibility_notes_job_maximum_passing_year_and_more"),
    ]

    def setUp(self):
        super().setUp()
        executor = MigrationExecutor(connection)
        executor.migrate(self.migrate_from)
        old_apps = executor.loader.project_state(self.migrate_from).apps
        User = old_apps.get_model("auth", "User")
        Job = old_apps.get_model("jobs", "Job")
        JobApplication = old_apps.get_model("applications", "JobApplication")
        user = User.objects.create(
            username="legacy-applicant",
            email="legacy@example.com",
            first_name="Legacy",
            last_name="Applicant",
            password="!",
        )
        job = Job.objects.create(
            title="Legacy Engineer",
            company="Legacy Company",
            location="Bengaluru",
            is_active=False,
        )
        application = JobApplication.objects.create(
            user_id=user.pk,
            job_id=job.pk,
            status="Shortlisted",
        )
        self.application_id = application.pk

        MigrationExecutor(connection).migrate(self.migrate_to)

    def tearDown(self):
        executor = MigrationExecutor(connection)
        executor.migrate(executor.loader.graph.leaf_nodes())
        super().tearDown()

    def test_existing_application_data_is_kept_and_history_is_backfilled(self):
        apps = MigrationExecutor(connection).loader.project_state(
            self.migrate_to
        ).apps
        JobApplication = apps.get_model("applications", "JobApplication")
        ApplicationStatusHistory = apps.get_model(
            "applications",
            "ApplicationStatusHistory",
        )
        application = JobApplication.objects.get(pk=self.application_id)
        history = ApplicationStatusHistory.objects.get(
            application_id=self.application_id
        )

        self.assertEqual(application.job.title, "Legacy Engineer")
        self.assertEqual(application.status, "Shortlisted")
        self.assertEqual(application.candidate_snapshot["email"], "legacy@example.com")
        self.assertEqual(history.status, "Shortlisted")
        self.assertEqual(history.created_at, application.applied_at)
