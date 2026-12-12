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
$env:GOOGLE_OAUTH_CLIENT_ID = "<your Google OAuth web client ID>"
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
$env:VITE_GOOGLE_CLIENT_ID = "<the same Google OAuth web client ID>"
npm run dev
```

The frontend environment file and local databases are intentionally excluded from Git. Do not commit credentials; provide `DB_PASSWORD` and `DJANGO_SECRET_KEY` through the local environment.

Google sign-in uses Google Identity Services in the browser and verifies the ID token on the Django server. Create an OAuth client of type **Web application**, allow the frontend origin (for example `http://localhost:5173`), and configure the same client ID as `GOOGLE_OAUTH_CLIENT_ID` on the backend and `VITE_GOOGLE_CLIENT_ID` in the frontend. A sample frontend environment file is available at [frontend/.env.example](frontend/.env.example). Google-created accounts are regular job-seeker accounts; administrator accounts must use their administrator credentials.

## Candidate profiles and hiring workflow

Job seekers complete **My Profile** with contact information, education, passing year, skills, and experience before applying. Upload a PDF, DOC, or DOCX resume (maximum 5 MB) in the profile; the resume is stored privately, copied to each application at submission time, and only the candidate and administrators can retrieve it. The frontend loads data for the active page and separates dashboard, job browsing/management, applications, profile, and user-list views into dedicated components.

Each job can define minimum education, passing-year limits, required skills, and experience. The jobs API reports eligibility to authenticated candidates, and the application API independently enforces the same criteria. Each application stores a snapshot of the candidate's profile at submission time.

Administrators can move applications through **Applied**, **Under Review**, **Shortlisted**, **Round 1 Scheduled**, **Round 1 Completed**, **Round 2 Scheduled**, **Round 2 Completed**, **Interview Scheduled**, **Interview**, **Offer Extended**, **Offer Accepted**, **Selected**, **Rejected**, and **Withdrawn**. Interview scheduling details, offer-letter text, and a timestamped status history are visible to the applicant and authorized administrators.

The admin application table includes a **Manage** action per applicant. Job management includes **See applicants** for each listing and opens a filtered applicant view. Hiring stages include Round 1 and Round 2 scheduled/completed statuses, with scheduling details available for scheduled rounds.

Authenticated frontend pages have browser routes: `/dashboard`, `/jobs` for job seekers, `/manage-jobs` for admins, `/applications`, `/profile`, and `/users` for admins. Applicant views can be filtered by job with `/applications?job=<job-id>`. Back/forward navigation and direct refresh are supported; production hosting should serve the frontend entry point for these routes.

## API

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/api/auth/register/` | Public; always creates a job seeker |
| `POST` | `/api/auth/google/` | Public; verified Google ID token |
| `POST` | `/api/auth/token/` | Public JWT login |
| `POST` | `/api/auth/token/refresh/` | Public JWT refresh |
| `GET` | `/api/auth/me/` | Authenticated |
| `GET`, `PATCH` | `/api/auth/profile/` | Authenticated candidate profile |
| `POST` | `/api/auth/profile/resume/` | Authenticated candidate; private resume upload |
| `GET` | `/api/auth/users/` | Admin |
| `GET` | `/api/jobs/`, `/api/jobs/{id}/` | Public; active listings only |
| `POST`, `PUT`, `PATCH`, `DELETE` | `/api/jobs/`, `/api/jobs/{id}/` | Admin |
| `POST` | `/api/applications/` | Authenticated job seeker |
| `GET` | `/api/applications/` | Own applications; admins see all |
| `PATCH` | `/api/applications/{id}/` | Admin; application status and review details |
| `GET` | `/api/applications/{id}/resume/` | Application owner or admin; private resume download |

Job listings support `search`, `location`, and `job_type` query parameters. Application creation accepts `{"job_id": <id>}`; the authenticated user and initial `Applied` status are set by the server.
