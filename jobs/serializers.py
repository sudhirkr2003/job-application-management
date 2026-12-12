from rest_framework import serializers

from .eligibility import evaluate_job_eligibility
from .models import Job


class JobSerializer(serializers.ModelSerializer):
    minimum_passing_year = serializers.IntegerField(
        min_value=1900,
        max_value=2100,
        allow_null=True,
        required=False,
    )
    maximum_passing_year = serializers.IntegerField(
        min_value=1900,
        max_value=2100,
        allow_null=True,
        required=False,
    )
    minimum_experience_years = serializers.IntegerField(
        min_value=0,
        max_value=100,
        required=False,
    )
    required_skills = serializers.ListField(
        child=serializers.CharField(max_length=80, trim_whitespace=True),
        allow_empty=True,
        required=False,
    )
    is_eligible = serializers.SerializerMethodField()
    eligibility_reasons = serializers.SerializerMethodField()

    class Meta:
        model = Job
        fields = [
            "id",
            "title",
            "company",
            "location",
            "description",
            "salary",
            "job_type",
            "minimum_education",
            "minimum_passing_year",
            "maximum_passing_year",
            "required_skills",
            "minimum_experience_years",
            "eligibility_notes",
            "is_eligible",
            "eligibility_reasons",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_required_skills(self, value):
        normalized = []
        seen = set()
        for skill in value:
            skill = skill.strip()
            if skill and skill.casefold() not in seen:
                normalized.append(skill)
                seen.add(skill.casefold())
        return normalized

    def validate(self, attrs):
        minimum_year = attrs.get(
            "minimum_passing_year",
            getattr(self.instance, "minimum_passing_year", None),
        )
        maximum_year = attrs.get(
            "maximum_passing_year",
            getattr(self.instance, "maximum_passing_year", None),
        )
        if (
            minimum_year is not None
            and maximum_year is not None
            and minimum_year > maximum_year
        ):
            raise serializers.ValidationError(
                {"maximum_passing_year": "Must be on or after the minimum passing year."}
            )
        return attrs

    def _eligibility(self, job):
        request = self.context.get("request")
        if (
            request is None
            or not request.user.is_authenticated
            or request.user.is_staff
        ):
            return None

        profile = getattr(request.user, "candidate_profile", None)
        if profile is None:
            return {
                "eligible": False,
                "reasons": ["Complete your candidate profile before applying."],
            }
        return evaluate_job_eligibility(profile, job)

    def get_is_eligible(self, job):
        result = self._eligibility(job)
        return result["eligible"] if result is not None else None

    def get_eligibility_reasons(self, job):
        result = self._eligibility(job)
        return result["reasons"] if result is not None else []
