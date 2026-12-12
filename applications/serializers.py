from django.db import IntegrityError, transaction
from django.core.files.base import ContentFile
from pathlib import Path
from rest_framework import serializers
from rest_framework.fields import CurrentUserDefault

from jobs.eligibility import evaluate_job_eligibility
from jobs.models import Job
from jobs.serializers import JobSerializer

from .models import ApplicationStatusHistory, JobApplication


class ApplicationStatusHistorySerializer(serializers.ModelSerializer):
    changed_by = serializers.CharField(
        source="changed_by.username",
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = ApplicationStatusHistory
        fields = ["status", "note", "changed_by", "created_at"]


class JobApplicationSerializer(serializers.ModelSerializer):
    job = JobSerializer(read_only=True, allow_null=True)
    job_id = serializers.PrimaryKeyRelatedField(
        queryset=Job.objects.filter(is_active=True),
        source="job",
        write_only=True,
    )
    user = serializers.HiddenField(default=CurrentUserDefault())
    user_id = serializers.IntegerField(read_only=True)
    username = serializers.CharField(
        source="user.username",
        read_only=True,
        allow_null=True,
    )
    status = serializers.ChoiceField(
        choices=JobApplication.Status.choices,
        read_only=True,
    )
    applied_at = serializers.DateTimeField(read_only=True)
    candidate_snapshot = serializers.JSONField(read_only=True)
    history = ApplicationStatusHistorySerializer(many=True, read_only=True)
    interview_at = serializers.DateTimeField(read_only=True)
    interview_mode = serializers.CharField(read_only=True)
    meeting_url = serializers.URLField(read_only=True)
    interview_address = serializers.CharField(read_only=True)
    interview_details = serializers.CharField(read_only=True)
    offer_letter_text = serializers.CharField(read_only=True)
    resume_available = serializers.SerializerMethodField()

    class Meta:
        model = JobApplication
        fields = [
            "id",
            "job",
            "job_id",
            "user",
            "user_id",
            "username",
            "status",
            "applied_at",
            "candidate_snapshot",
            "resume_available",
            "interview_at",
            "interview_mode",
            "meeting_url",
            "interview_address",
            "interview_details",
            "offer_letter_text",
            "history",
        ]
        validators = []

    def validate(self, attrs):
        user = attrs.get("user")
        job = attrs.get("job")
        if (
            self.instance is None
            and user is not None
            and job is not None
            and JobApplication.objects.filter(user=user, job=job).exists()
        ):
            raise serializers.ValidationError(
                {"job_id": "You have already applied for this job."}
            )
        if self.instance is None and user is not None and job is not None:
            profile = getattr(user, "candidate_profile", None)
            if profile is None:
                raise serializers.ValidationError(
                    {"profile": "Complete your candidate profile before applying."}
                )
            result = evaluate_job_eligibility(profile, job)
            if not result["eligible"]:
                raise serializers.ValidationError(
                    {
                        "eligibility": result["reasons"],
                        "missing_profile_fields": result["missing_profile_fields"],
                    }
                )
        return attrs

    def create(self, validated_data):
        try:
            with transaction.atomic():
                user = validated_data["user"]
                profile = user.candidate_profile
                validated_data["candidate_snapshot"] = (
                    profile.to_application_snapshot(user)
                )
                with profile.resume.open("rb") as resume_file:
                    validated_data["resume"] = ContentFile(
                        resume_file.read(),
                        name=Path(profile.resume.name).name,
                    )
                application = super().create(validated_data)
                ApplicationStatusHistory.objects.create(
                    application=application,
                    status=application.status,
                    changed_by=user,
                )
                return application
        except IntegrityError:
            user = validated_data["user"]
            job = validated_data["job"]
            if JobApplication.objects.filter(user=user, job=job).exists():
                raise serializers.ValidationError(
                    {"job_id": "You have already applied for this job."}
                )
            raise

    def get_resume_available(self, application):
        return bool(application.resume)


class ApplicationStatusSerializer(serializers.ModelSerializer):
    note = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = JobApplication
        fields = [
            "status",
            "note",
            "interview_at",
            "interview_mode",
            "meeting_url",
            "interview_address",
            "interview_details",
            "offer_letter_text",
        ]

    def validate(self, attrs):
        status_value = attrs.get("status", self.instance.status)
        interview_mode = attrs.get(
            "interview_mode",
            self.instance.interview_mode,
        )
        scheduled_statuses = {
            JobApplication.Status.ROUND_1_SCHEDULED,
            JobApplication.Status.ROUND_2_SCHEDULED,
            JobApplication.Status.INTERVIEW_SCHEDULED,
        }
        if status_value in scheduled_statuses:
            if attrs.get("interview_at", self.instance.interview_at) is None:
                raise serializers.ValidationError(
                    {"interview_at": "A date and time are required when scheduling."}
                )
            if not interview_mode:
                raise serializers.ValidationError(
                    {"interview_mode": "Choose virtual or in-person for this round."}
                )
            if interview_mode == JobApplication.InterviewMode.VIRTUAL:
                if not attrs.get("meeting_url", self.instance.meeting_url):
                    raise serializers.ValidationError(
                        {"meeting_url": "A meeting URL is required for virtual rounds."}
                    )
                attrs["interview_address"] = ""
            elif not attrs.get(
                "interview_address",
                self.instance.interview_address,
            ).strip():
                raise serializers.ValidationError(
                    {"interview_address": "An address is required for in-person rounds."}
                )
            else:
                attrs["meeting_url"] = ""

        if status_value == JobApplication.Status.OFFER_EXTENDED:
            offer_letter = attrs.get(
                "offer_letter_text",
                self.instance.offer_letter_text,
            )
            if not offer_letter.strip():
                raise serializers.ValidationError(
                    {"offer_letter_text": "An offer letter is required when extending an offer."}
                )

        if attrs.get("offer_letter_text") and status_value not in (
            JobApplication.Status.OFFER_EXTENDED,
            JobApplication.Status.OFFER_ACCEPTED,
        ):
            raise serializers.ValidationError(
                {
                    "offer_letter_text":
                        "An offer letter can only be added to an extended or accepted offer."
                }
            )
        return attrs

    def update(self, instance, validated_data):
        note = validated_data.pop("note", "")
        actor = self.context["request"].user
        with transaction.atomic():
            application = super().update(instance, validated_data)
            ApplicationStatusHistory.objects.create(
                application=application,
                status=application.status,
                note=note,
                changed_by=actor,
            )
        return application

    def to_internal_value(self, data):
        if not hasattr(data, "keys"):
            return super().to_internal_value(data)

        allowed_fields = {
            "status",
            "note",
            "interview_at",
            "interview_mode",
            "meeting_url",
            "interview_address",
            "interview_details",
            "offer_letter_text",
        }
        unexpected_fields = set(data.keys()) - allowed_fields
        if unexpected_fields:
            raise serializers.ValidationError(
                {
                    "non_field_errors": [
                        "Only application review fields can be changed here."
                    ]
                }
            )
        return super().to_internal_value(data)
