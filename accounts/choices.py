from django.db import models


class EducationLevel(models.TextChoices):
    HIGH_SCHOOL = "high_school", "High school"
    DIPLOMA = "diploma", "Diploma"
    BACHELORS = "bachelors", "Bachelor's degree"
    MASTERS = "masters", "Master's degree"
    DOCTORATE = "doctorate", "Doctorate"
    OTHER = "other", "Other"


EDUCATION_RANK = {
    EducationLevel.HIGH_SCHOOL: 1,
    EducationLevel.DIPLOMA: 2,
    EducationLevel.BACHELORS: 3,
    EducationLevel.MASTERS: 4,
    EducationLevel.DOCTORATE: 5,
    EducationLevel.OTHER: 0,
}
