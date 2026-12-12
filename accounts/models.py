from pathlib import Path

from django.conf import settings
from django.db import models

from .choices import EducationLevel
from .storage import PrivateResumeStorage


class CandidateProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="candidate_profile",
    )
    phone_number = models.CharField(max_length=30, blank=True)
    location = models.CharField(max_length=150, blank=True)
    education_level = models.CharField(
        max_length=20,
        choices=EducationLevel.choices,
        blank=True,
    )
    field_of_study = models.CharField(max_length=150, blank=True)
    institution = models.CharField(max_length=200, blank=True)
    passing_year = models.PositiveSmallIntegerField(null=True, blank=True)
    skills = models.JSONField(default=list, blank=True)
    resume = models.FileField(
        upload_to="candidate_resumes/%Y/%m/",
        blank=True,
        storage=PrivateResumeStorage(),
    )
    years_experience = models.PositiveSmallIntegerField(default=0)
    professional_summary = models.TextField(blank=True)
    linkedin_url = models.URLField(blank=True)
    portfolio_url = models.URLField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["user__username"]

    def missing_required_fields(self):
        required_fields = {
            "phone_number": self.phone_number,
            "location": self.location,
            "education_level": self.education_level,
            "field_of_study": self.field_of_study,
            "institution": self.institution,
            "passing_year": self.passing_year,
            "skills": self.skills,
            "resume": self.resume,
        }
        return [
            field_name
            for field_name, value in required_fields.items()
            if not value
        ]

    def to_application_snapshot(self, user):
        return {
            "first_name": user.first_name,
            "last_name": user.last_name,
            "email": user.email,
            "phone_number": self.phone_number,
            "location": self.location,
            "education_level": self.education_level,
            "field_of_study": self.field_of_study,
            "institution": self.institution,
            "passing_year": self.passing_year,
            "skills": list(self.skills),
            "resume_name": Path(self.resume.name).name if self.resume else "",
            "years_experience": self.years_experience,
            "professional_summary": self.professional_summary,
            "linkedin_url": self.linkedin_url,
            "portfolio_url": self.portfolio_url,
        }
