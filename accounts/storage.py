import os
from pathlib import Path

from django.conf import settings
from django.core.files.storage import FileSystemStorage


class PrivateResumeStorage(FileSystemStorage):
    def __init__(self):
        location = os.environ.get(
            "CAREERTRACK_PRIVATE_MEDIA_ROOT",
            str(Path(settings.BASE_DIR) / "private_uploads"),
        )
        super().__init__(location=location, base_url=None)

    def deconstruct(self):
        return ("accounts.storage.PrivateResumeStorage", (), {})
