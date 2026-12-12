import datetime

import django.db.models.deletion
import django.utils.timezone
from django.db import migrations, models


def preserve_legacy_applications(apps, schema_editor):
    Job = apps.get_model("jobs", "Job")
    JobApplication = apps.get_model("applications", "JobApplication")
    database = schema_editor.connection.alias

    for application in JobApplication.objects.using(database).all().iterator():
        job = Job.objects.using(database).create(
            title=application.job_role,
            company=application.company_name,
            location=application.job_location,
            description=application.job_description or "",
            is_active=False,
        )
        applied_at = django.utils.timezone.make_aware(
            datetime.datetime.combine(
                application.application_date,
                datetime.time.min,
            ),
            django.utils.timezone.get_current_timezone(),
        )
        status = (
            "Shortlisted"
            if application.status == "Assessment"
            else application.status
        )
        JobApplication.objects.using(database).filter(pk=application.pk).update(
            job_id=job.pk,
            applied_at=applied_at,
            status=status,
        )


class Migration(migrations.Migration):
    dependencies = [
        ("applications", "0001_initial"),
        ("jobs", "0003_job_model_and_application_state"),
    ]

    operations = [
        migrations.AddField(
            model_name="jobapplication",
            name="job",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="applications",
                to="jobs.job",
            ),
        ),
        migrations.AddField(
            model_name="jobapplication",
            name="applied_at",
            field=models.DateTimeField(null=True),
        ),
        migrations.RunPython(
            preserve_legacy_applications,
            migrations.RunPython.noop,
        ),
        migrations.AlterField(
            model_name="jobapplication",
            name="status",
            field=models.CharField(
                choices=[
                    ("Applied", "Applied"),
                    ("Shortlisted", "Shortlisted"),
                    ("Interview", "Interview"),
                    ("Selected", "Selected"),
                    ("Rejected", "Rejected"),
                ],
                default="Applied",
                max_length=20,
            ),
        ),
        migrations.RemoveField(
            model_name="jobapplication",
            name="company_name",
        ),
        migrations.RemoveField(
            model_name="jobapplication",
            name="job_role",
        ),
        migrations.RemoveField(
            model_name="jobapplication",
            name="job_location",
        ),
        migrations.RemoveField(
            model_name="jobapplication",
            name="application_date",
        ),
        migrations.RemoveField(
            model_name="jobapplication",
            name="job_description",
        ),
        migrations.RemoveField(
            model_name="jobapplication",
            name="created_at",
        ),
        migrations.RemoveField(
            model_name="jobapplication",
            name="updated_at",
        ),
        migrations.AlterField(
            model_name="jobapplication",
            name="applied_at",
            field=models.DateTimeField(default=django.utils.timezone.now),
        ),
        migrations.AlterModelOptions(
            name="jobapplication",
            options={"ordering": ["-applied_at"]},
        ),
        migrations.AddConstraint(
            model_name="jobapplication",
            constraint=models.UniqueConstraint(
                fields=("user", "job"),
                name="unique_user_job_application",
            ),
        ),
    ]
