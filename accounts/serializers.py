from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import CandidateProfile
from .resume_validation import validate_resume_upload

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    email = serializers.EmailField(required=True)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "password",
        ]
        read_only_fields = ["id"]

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )
        return value

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages) from error
        return value

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class UserSerializer(serializers.ModelSerializer):
    candidate_profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "is_staff",
            "date_joined",
            "candidate_profile",
        ]
        read_only_fields = fields

    def get_candidate_profile(self, user):
        profile, _ = CandidateProfile.objects.get_or_create(user=user)
        return CandidateProfileSerializer(profile).data


class CandidateProfileSerializer(serializers.ModelSerializer):
    missing_required_fields = serializers.SerializerMethodField()
    has_resume = serializers.SerializerMethodField()
    resume_filename = serializers.SerializerMethodField()
    years_experience = serializers.IntegerField(
        min_value=0,
        max_value=100,
        required=False,
    )

    class Meta:
        model = CandidateProfile
        fields = [
            "phone_number",
            "location",
            "education_level",
            "field_of_study",
            "institution",
            "passing_year",
            "skills",
            "has_resume",
            "resume_filename",
            "years_experience",
            "professional_summary",
            "linkedin_url",
            "portfolio_url",
            "missing_required_fields",
            "updated_at",
        ]
        read_only_fields = ["missing_required_fields", "updated_at"]
        extra_kwargs = {
            "skills": {"required": False},
            "years_experience": {"required": False},
        }

    def validate_skills(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("Skills must be a list.")
        normalized = []
        seen = set()
        for skill in value:
            skill = skill.strip()
            if skill and skill.casefold() not in seen:
                normalized.append(skill)
                seen.add(skill.casefold())
        return normalized

    def validate_passing_year(self, value):
        if value is not None and not 1900 <= value <= 2100:
            raise serializers.ValidationError(
                "Passing year must be between 1900 and 2100."
            )
        return value

    def get_has_resume(self, profile):
        return bool(profile.resume)

    def get_resume_filename(self, profile):
        return profile.resume.name.rsplit("/", 1)[-1] if profile.resume else ""

    def get_missing_required_fields(self, profile):
        return profile.missing_required_fields()


class CandidateResumeUploadSerializer(serializers.Serializer):
    resume = serializers.FileField()

    def validate_resume(self, value):
        return validate_resume_upload(value)


class GoogleTokenSerializer(serializers.Serializer):
    credential = serializers.CharField()
