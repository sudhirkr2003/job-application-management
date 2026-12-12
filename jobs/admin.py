from django.contrib import admin
from .models import Job


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "company",
        "location",
        "job_type",
        "minimum_education",
        "is_active",
    )
    list_filter = ("is_active", "job_type")
    search_fields = ("title", "company", "location")