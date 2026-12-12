from django.contrib import admin

from .models import CandidateProfile


@admin.register(CandidateProfile)
class CandidateProfileAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "education_level",
        "institution",
        "passing_year",
        "resume_filename",
    )
    search_fields = ("user__username", "user__email", "institution", "field_of_study")
    exclude = ("resume",)

    @admin.display(description="Resume")
    def resume_filename(self, profile):
        return profile.resume.name.rsplit("/", 1)[-1] if profile.resume else "Not uploaded"
