from django.contrib import admin

from .models import JobApplication


@admin.register(JobApplication)
class JobApplicationAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "job", "status", "applied_at")
    list_filter = ("status", "applied_at")
    search_fields = ("user__username", "job__title", "job__company")
