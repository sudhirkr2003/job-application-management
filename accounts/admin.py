from django.contrib import admin

from .models import CandidateProfile


@admin.register(CandidateProfile)
class CandidateProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "education_level", "institution", "passing_year")
    search_fields = ("user__username", "user__email", "institution", "field_of_study")
