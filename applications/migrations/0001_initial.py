from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        ("jobs", "0002_jobapplication_user_and_more"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            database_operations=[],
            state_operations=[
                migrations.CreateModel(
                    name="JobApplication",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True,
                                primary_key=True,
                                serialize=False,
                                verbose_name="ID",
                            ),
                        ),
                        ("company_name", models.CharField(max_length=150)),
                        ("job_role", models.CharField(max_length=150)),
                        ("job_location", models.CharField(max_length=100)),
                        ("application_date", models.DateField()),
                        (
                            "status",
                            models.CharField(
                                choices=[
                                    ("Applied", "Applied"),
                                    ("Assessment", "Assessment"),
                                    ("Interview", "Interview"),
                                    ("Selected", "Selected"),
                                    ("Rejected", "Rejected"),
                                ],
                                default="Applied",
                                max_length=20,
                            ),
                        ),
                        (
                            "job_description",
                            models.TextField(blank=True, null=True),
                        ),
                        ("created_at", models.DateTimeField(auto_now_add=True)),
                        ("updated_at", models.DateTimeField(auto_now=True)),
                        (
                            "user",
                            models.ForeignKey(
                                blank=True,
                                null=True,
                                on_delete=django.db.models.deletion.CASCADE,
                                related_name="applications",
                                to=settings.AUTH_USER_MODEL,
                            ),
                        ),
                    ],
                    options={"db_table": "jobs_jobapplication"},
                ),
            ],
        ),
    ]
