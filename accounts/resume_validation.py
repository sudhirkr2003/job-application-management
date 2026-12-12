from pathlib import Path
from zipfile import BadZipFile, ZipFile

from rest_framework import serializers


MAX_RESUME_SIZE = 5 * 1024 * 1024
ALLOWED_RESUME_EXTENSIONS = {".pdf", ".doc", ".docx"}
DOC_SIGNATURE = bytes.fromhex("D0CF11E0A1B11AE1")


def validate_resume_upload(upload):
    extension = Path(upload.name).suffix.lower()
    if extension not in ALLOWED_RESUME_EXTENSIONS:
        raise serializers.ValidationError(
            "Upload a PDF, DOC, or DOCX resume."
        )
    if upload.size > MAX_RESUME_SIZE:
        raise serializers.ValidationError(
            "Resume files must be 5 MB or smaller."
        )

    signature = upload.read(8)
    upload.seek(0)
    if extension == ".pdf" and signature.startswith(b"%PDF-"):
        return upload
    if extension == ".doc" and signature == DOC_SIGNATURE:
        return upload
    if extension == ".docx":
        try:
            with ZipFile(upload) as archive:
                file_names = set(archive.namelist())
        except BadZipFile as error:
            raise serializers.ValidationError(
                "The DOCX file is not a valid Word document."
            ) from error
        finally:
            upload.seek(0)

        if {"[Content_Types].xml", "word/document.xml"}.issubset(file_names):
            return upload

    raise serializers.ValidationError(
        "The file contents do not match a supported resume format."
    )
