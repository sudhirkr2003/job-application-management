from django.db import models

from accounts.choices import EducationLevel


class Job(models.Model):
    class JobType(models.TextChoices):
        FULL_TIME = "Full-time", "Full-time"
        PART_TIME = "Part-time", "Part-time"
        CONTRACT = "Contract", "Contract"
        INTERNSHIP = "Internship", "Internship"
        TEMPORARY = "Temporary", "Temporary"

    title = models.CharField(max_length=150)
    company = models.CharField(max_length=150)
    location = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    salary = models.CharField(max_length=100, blank=True)
    job_type = models.CharField(
        max_length=20,
        choices=JobType.choices,
        blank=True,
        default="",
    )
    minimum_education = models.CharField(
        max_length=20,
        choices=EducationLevel.choices,
        blank=True,
        default="",
    )
    minimum_passing_year = models.PositiveSmallIntegerField(null=True, blank=True)
    maximum_passing_year = models.PositiveSmallIntegerField(null=True, blank=True)
    required_skills = models.JSONField(default=list, blank=True)
    minimum_experience_years = models.PositiveSmallIntegerField(default=0)
    eligibility_notes = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "title"]

    def __str__(self):
        return f"{self.title} at {self.company}"
