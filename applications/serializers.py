from django.db import IntegrityError, transaction
from rest_framework import serializers
from rest_framework.fields import CurrentUserDefault

from jobs.models import Job
from jobs.serializers import JobSerializer

from .models import JobApplication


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
        return attrs

    def create(self, validated_data):
        try:
            with transaction.atomic():
                return super().create(validated_data)
        except IntegrityError:
            user = validated_data["user"]
            job = validated_data["job"]
            if JobApplication.objects.filter(user=user, job=job).exists():
                raise serializers.ValidationError(
                    {"job_id": "You have already applied for this job."}
                )
            raise


class ApplicationStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = JobApplication
        fields = ["status"]

    def to_internal_value(self, data):
        if not hasattr(data, "keys"):
            return super().to_internal_value(data)

        unexpected_fields = set(data.keys()) - {"status"}
        if unexpected_fields:
            raise serializers.ValidationError(
                {"non_field_errors": ["Only application status can be changed here."]}
            )
        return super().to_internal_value(data)
