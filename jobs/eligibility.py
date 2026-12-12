from accounts.choices import EDUCATION_RANK


def evaluate_job_eligibility(profile, job):
    missing_profile_fields = profile.missing_required_fields()
    if missing_profile_fields:
        return {
            "eligible": False,
            "reasons": ["Complete your candidate profile before applying."],
            "missing_profile_fields": missing_profile_fields,
        }

    reasons = []
    minimum_rank = EDUCATION_RANK.get(job.minimum_education, 0)
    candidate_rank = EDUCATION_RANK.get(profile.education_level, 0)

    if minimum_rank and candidate_rank < minimum_rank:
        reasons.append(f"Requires {job.get_minimum_education_display()} or higher.")
    if (
        job.minimum_passing_year is not None
        and profile.passing_year < job.minimum_passing_year
    ):
        reasons.append(f"Graduation year must be {job.minimum_passing_year} or later.")
    if (
        job.maximum_passing_year is not None
        and profile.passing_year > job.maximum_passing_year
    ):
        reasons.append(f"Graduation year must be {job.maximum_passing_year} or earlier.")

    candidate_skills = {skill.strip().casefold() for skill in profile.skills}
    missing_skills = [
        skill for skill in job.required_skills
        if skill.strip().casefold() not in candidate_skills
    ]
    if missing_skills:
        reasons.append(f"Missing required skills: {', '.join(missing_skills)}.")
    if profile.years_experience < job.minimum_experience_years:
        reasons.append(
            f"Requires at least {job.minimum_experience_years} years of experience."
        )

    return {
        "eligible": not reasons,
        "reasons": reasons,
        "missing_profile_fields": [],
    }
