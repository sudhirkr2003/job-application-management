from django.contrib import admin

from .models import ApplicationStatusHistory, JobApplication


class ApplicationStatusHistoryInline(admin.TabularInline):
    model = ApplicationStatusHistory
    extra = 0
    readonly_fields = ("status", "note", "changed_by", "created_at")


@admin.register(JobApplication)
class JobApplicationAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "job", "status", "applied_at")
    list_filter = ("status", "applied_at")
    search_fields = ("user__username", "user__email", "job__title", "job__company")
    inlines = [ApplicationStatusHistoryInline]
    exclude = ("resume",)
