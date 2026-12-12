# CareerTrack

CareerTrack is a Django REST Framework and React job application tracker. Job seekers use one account for browsing, one-click applications, and status tracking. Staff accounts manage listings and review applicants.

## Backend setup

Install the Python dependencies, configure the database through environment variables, then apply migrations:

```powershell
python -m pip install -r requirements.txt
$env:DB_ENGINE = "django.db.backends.mysql"
$env:DB_NAME = "job_tacker"
$env:DB_USER = "root"
$env:DB_PASSWORD = "<your local MySQL password>"
$env:DB_HOST = "localhost"
$env:DB_PORT = "3306"
$env:DJANGO_SECRET_KEY = "<a private Django secret>"
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

The database name defaults to the existing `job_tacker` value. No database or application records are deleted by the migrations. Existing application rows are linked to inactive historical job listings, their applied dates are retained, and the former `Assessment` status is migrated to `Shortlisted`.

For a disposable local test database, set `DB_ENGINE` to `django.db.backends.sqlite3` and `DB_NAME` to `:memory:` before running:

```powershell
python manage.py test accounts jobs applications
```

## Frontend setup

```powershell
cd frontend
npm install
$env:VITE_API_BASE_URL = "http://127.0.0.1:8000/api"
npm run dev
```

The frontend environment file and local databases are intentionally excluded from Git. Do not commit credentials; provide `DB_PASSWORD` and `DJANGO_SECRET_KEY` through the local environment.

## API

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/api/auth/register/` | Public; always creates a job seeker |
| `POST` | `/api/auth/token/` | Public JWT login |
| `POST` | `/api/auth/token/refresh/` | Public JWT refresh |
| `GET` | `/api/auth/me/` | Authenticated |
| `GET` | `/api/auth/users/` | Admin |
| `GET` | `/api/jobs/`, `/api/jobs/{id}/` | Public; active listings only |
| `POST`, `PUT`, `PATCH`, `DELETE` | `/api/jobs/`, `/api/jobs/{id}/` | Admin |
| `POST` | `/api/applications/` | Authenticated job seeker |
| `GET` | `/api/applications/` | Own applications; admins see all |
| `PATCH` | `/api/applications/{id}/` | Admin; status only |

Job listings support `search`, `location`, and `job_type` query parameters. Application creation accepts `{"job_id": <id>}`; the authenticated user and initial `Applied` status are set by the server.
