from django.conf import settings
from django.db import models
from django.utils import timezone

from accounts.storage import PrivateResumeStorage


class JobApplication(models.Model):
    class InterviewMode(models.TextChoices):
        VIRTUAL = "virtual", "Virtual"
        IN_PERSON = "in_person", "In person"

    class Status(models.TextChoices):
        APPLIED = "Applied", "Applied"
        UNDER_REVIEW = "Under Review", "Under Review"
        SHORTLISTED = "Shortlisted", "Shortlisted"
        ROUND_1_SCHEDULED = "Round 1 Scheduled", "Round 1 Scheduled"
        ROUND_1_COMPLETED = "Round 1 Completed", "Round 1 Completed"
        ROUND_2_SCHEDULED = "Round 2 Scheduled", "Round 2 Scheduled"
        ROUND_2_COMPLETED = "Round 2 Completed", "Round 2 Completed"
        INTERVIEW_SCHEDULED = "Interview Scheduled", "Interview Scheduled"
        INTERVIEW = "Interview", "Interview"
        OFFER_EXTENDED = "Offer Extended", "Offer Extended"
        OFFER_ACCEPTED = "Offer Accepted", "Offer Accepted"
        SELECTED = "Selected", "Selected"
        REJECTED = "Rejected", "Rejected"
        WITHDRAWN = "Withdrawn", "Withdrawn"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="applications",
        null=True,
        blank=True,
    )
    job = models.ForeignKey(
        "jobs.Job",
        on_delete=models.SET_NULL,
        related_name="applications",
        null=True,
        blank=True,
    )
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.APPLIED,
    )
    applied_at = models.DateTimeField(default=timezone.now)
    candidate_snapshot = models.JSONField(default=dict)
    resume = models.FileField(
        upload_to="application_resumes/%Y/%m/",
        blank=True,
        storage=PrivateResumeStorage(),
    )
    interview_at = models.DateTimeField(null=True, blank=True)
    interview_mode = models.CharField(
        max_length=10,
        choices=InterviewMode.choices,
        blank=True,
    )
    meeting_url = models.URLField(max_length=500, blank=True)
    interview_address = models.TextField(blank=True)
    interview_details = models.TextField(blank=True)
    offer_letter_text = models.TextField(blank=True)

    class Meta:
        db_table = "jobs_jobapplication"
        ordering = ["-applied_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "job"],
                name="unique_user_job_application",
            ),
        ]

    def __str__(self):
        return f"{self.user or 'Unknown user'} — {self.job or 'Deleted job'}"


class ApplicationStatusHistory(models.Model):
    application = models.ForeignKey(
        JobApplication,
        on_delete=models.CASCADE,
        related_name="history",
    )
    status = models.CharField(max_length=24, choices=JobApplication.Status.choices)
    note = models.TextField(blank=True)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="application_status_changes",
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self):
        return f"{self.application_id}: {self.status}"
