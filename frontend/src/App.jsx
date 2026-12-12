import { useCallback, useEffect, useMemo, useState } from "react";

import {
    createApplication,
    createJob,
    deleteJob,
    downloadApplicationResume,
    getApplications,
    getCandidateProfile,
    getJobs,
    getUsers,
    updateApplicationStatus,
    updateCandidateProfile,
    updateJob,
    uploadCandidateResume
} from "./api";
import JobFormModal from "./components/JobFormModal";
import BrowseJobsPage from "./pages/BrowseJobsPage";
import DashboardPage from "./pages/DashboardPage";
import ManageJobsPage from "./pages/ManageJobsPage";
import MyApplicationsPage from "./pages/MyApplicationsPage";
import ProfilePage from "./pages/ProfilePage";
import UsersPage from "./pages/UsersPage";

const EMPTY_JOB = {
    title: "",
    company: "",
    location: "",
    description: "",
    salary: "",
    job_type: "",
    minimum_education: "",
    minimum_passing_year: "",
    maximum_passing_year: "",
    required_skills: "",
    minimum_experience_years: "0",
    eligibility_notes: "",
    is_active: true
};

function responseItems(data) {
    if (Array.isArray(data)) return data;
    return data.results || [];
}

function errorMessage(error, fallback) {
    const data = error.response?.data;
    if (!data) return fallback;
    if (typeof data === "string") return data;
    return Object.values(data).flat().join(" ");
}

function App({ user, onLogout }) {
    const isAdmin = Boolean(user.is_staff);
    const [activeView, setActiveView] = useState("dashboard");
    const [jobs, setJobs] = useState([]);
    const [applications, setApplications] = useState([]);
    const [registeredUsers, setRegisteredUsers] = useState([]);
    const [candidateProfile, setCandidateProfile] = useState(user.candidate_profile || {});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [jobTypeFilter, setJobTypeFilter] = useState("All");
    const [editingJob, setEditingJob] = useState(null);
    const [jobFormOpen, setJobFormOpen] = useState(false);
    const [jobForm, setJobForm] = useState(EMPTY_JOB);
    const [savingJob, setSavingJob] = useState(false);

    const requestViewData = useCallback(async view => {
        if (view === "dashboard") {
            const [jobsResponse, applicationsResponse, usersResponse] = await Promise.all([
                getJobs(),
                getApplications(),
                isAdmin ? getUsers() : Promise.resolve({ data: [] })
            ]);
            return {
                jobs: responseItems(jobsResponse.data),
                applications: responseItems(applicationsResponse.data),
                users: responseItems(usersResponse.data)
            };
        }
        if (view === "jobs") {
            const jobsResponse = await getJobs();
            const jobsData = responseItems(jobsResponse.data);
            if (isAdmin) return { jobs: jobsData };
            const applicationsResponse = await getApplications();
            return {
                jobs: jobsData,
                applications: responseItems(applicationsResponse.data)
            };
        }
        if (view === "applications") {
            const response = await getApplications();
            return { applications: responseItems(response.data) };
        }
        if (view === "profile" && !isAdmin) {
            const response = await getCandidateProfile();
            return { profile: response.data };
        }
        if (view === "users" && isAdmin) {
            const response = await getUsers();
            return { users: responseItems(response.data) };
        }
        return {};
    }, [isAdmin]);

    const applyViewData = useCallback(data => {
        if ("jobs" in data) setJobs(data.jobs);
        if ("applications" in data) setApplications(data.applications);
        if ("users" in data) setRegisteredUsers(data.users);
        if ("profile" in data) setCandidateProfile(data.profile);
    }, []);

    const loadData = useCallback(async (view = activeView) => {
        setError("");
        try {
            applyViewData(await requestViewData(view));
        } catch (requestError) {
            setError(errorMessage(
                requestError,
                "Unable to load this page. Check that the backend is running."
            ));
        } finally {
            setLoading(false);
        }
    }, [activeView, applyViewData, requestViewData]);

    useEffect(() => {
        let isActive = true;
        requestViewData(activeView)
            .then(data => {
                if (isActive) applyViewData(data);
            })
            .catch(requestError => {
                if (isActive) {
                    setError(errorMessage(
                        requestError,
                        "Unable to load this page. Check that the backend is running."
                    ));
                }
            })
            .finally(() => {
                if (isActive) setLoading(false);
            });
        return () => {
            isActive = false;
        };
    }, [activeView, applyViewData, requestViewData]);

    const navigateTo = view => {
        if (view !== activeView) setLoading(true);
        setActiveView(view);
        setSearch("");
        setError("");
        setNotice("");
    };

    const filteredJobs = useMemo(() => {
        const query = search.trim().toLowerCase();
        return jobs.filter(job => {
            const matchesSearch = !query || [
                job.title,
                job.company,
                job.location,
                job.description
            ].some(value => value?.toLowerCase().includes(query));
            const matchesType = jobTypeFilter === "All" || job.job_type === jobTypeFilter;
            return matchesSearch && matchesType;
        });
    }, [jobs, search, jobTypeFilter]);

    const filteredApplications = useMemo(() => {
        const query = search.trim().toLowerCase();
        return applications.filter(application => {
            const job = application.job || {};
            const matchesSearch = !query || [
                job.title,
                job.company,
                job.location,
                application.username,
                application.candidate_snapshot?.email
            ].some(value => value?.toLowerCase().includes(query));
            const matchesStatus =
                statusFilter === "All" || application.status === statusFilter;
            return matchesSearch && matchesStatus;
        });
    }, [applications, search, statusFilter]);

    const appliedJobIds = useMemo(
        () => new Set(applications.map(application => application.job?.id)),
        [applications]
    );

    const displayName = user.first_name
        ? `${user.first_name} ${user.last_name || ""}`.trim()
        : user.username;

    const applyForJob = async job => {
        setError("");
        setNotice("");
        try {
            await createApplication({ job_id: job.id });
            await loadData("jobs");
            setNotice(`Your application for ${job.title} was submitted.`);
        } catch (requestError) {
            setError(errorMessage(requestError, "Unable to submit your application."));
        }
    };

    const openJobForm = job => {
        setEditingJob(job || null);
        setJobFormOpen(true);
        setJobForm(job ? {
            title: job.title,
            company: job.company,
            location: job.location,
            description: job.description || "",
            salary: job.salary || "",
            job_type: job.job_type || "",
            minimum_education: job.minimum_education || "",
            minimum_passing_year: job.minimum_passing_year ?? "",
            maximum_passing_year: job.maximum_passing_year ?? "",
            required_skills: (job.required_skills || []).join(", "),
            minimum_experience_years: String(job.minimum_experience_years || 0),
            eligibility_notes: job.eligibility_notes || "",
            is_active: job.is_active
        } : { ...EMPTY_JOB });
        setError("");
        setNotice("");
    };

    const handleJobFormChange = event => {
        const { name, value, type, checked } = event.target;
        setJobForm(previous => ({
            ...previous,
            [name]: type === "checkbox" ? checked : value
        }));
    };

    const saveJob = async event => {
        event.preventDefault();
        setSavingJob(true);
        setError("");
        setNotice("");
        try {
            const payload = {
                ...jobForm,
                minimum_passing_year: jobForm.minimum_passing_year
                    ? Number(jobForm.minimum_passing_year)
                    : null,
                maximum_passing_year: jobForm.maximum_passing_year
                    ? Number(jobForm.maximum_passing_year)
                    : null,
                minimum_experience_years: Number(jobForm.minimum_experience_years || 0),
                required_skills: jobForm.required_skills
                    .split(",")
                    .map(skill => skill.trim())
                    .filter(Boolean)
            };
            if (editingJob) {
                await updateJob(editingJob.id, payload);
                setNotice("Job listing updated.");
            } else {
                await createJob(payload);
                setNotice("Job listing created.");
            }
            setEditingJob(null);
            setJobFormOpen(false);
            await loadData("jobs");
        } catch (requestError) {
            setError(errorMessage(requestError, "Unable to save the job listing."));
        } finally {
            setSavingJob(false);
        }
    };

    const toggleJobStatus = async job => {
        setError("");
        try {
            await updateJob(job.id, { is_active: !job.is_active });
            await loadData("jobs");
        } catch (requestError) {
            setError(errorMessage(requestError, "Unable to update the job listing."));
        }
    };

    const removeJob = async job => {
        if (!window.confirm(
            `Delete "${job.title}"? Existing applications will remain in history.`
        )) return;
        setError("");
        try {
            await deleteJob(job.id);
            setNotice("Job listing deleted.");
            await loadData("jobs");
        } catch (requestError) {
            setError(errorMessage(requestError, "Unable to delete the job listing."));
        }
    };

    const changeApplicationStatus = async (application, data) => {
        setError("");
        setNotice("");
        try {
            await updateApplicationStatus(application.id, data);
            await loadData("applications");
            setNotice(`Application #${application.id} updated.`);
        } catch (requestError) {
            setError(errorMessage(requestError, "Unable to update application status."));
        }
    };

    const handleResumeDownload = async application => {
        setError("");
        try {
            const response = await downloadApplicationResume(application.id);
            const objectUrl = URL.createObjectURL(response.data);
            const link = document.createElement("a");
            link.href = objectUrl;
            link.download = application.candidate_snapshot?.resume_name
                || `resume-${application.id}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        } catch (requestError) {
            setError(errorMessage(requestError, "Unable to download the resume."));
        }
    };

    const saveCandidateProfile = async data => {
        setError("");
        setNotice("");
        try {
            const response = await updateCandidateProfile(data);
            setCandidateProfile(response.data);
            await loadData("profile");
            setNotice("Your candidate profile was saved.");
            return response.data;
        } catch (requestError) {
            setError(errorMessage(requestError, "Unable to save your profile."));
            return null;
        }
    };

    const handleResumeUpload = async file => {
        setError("");
        setNotice("");
        try {
            const response = await uploadCandidateResume(file);
            setCandidateProfile(response.data);
            await loadData("profile");
            setNotice("Your resume was uploaded securely.");
            return true;
        } catch (requestError) {
            setError(errorMessage(requestError, "Unable to upload your resume."));
            return false;
        }
    };

    const navItems = isAdmin
        ? [
            ["dashboard", "Dashboard", "bi-grid-1x2-fill"],
            ["jobs", "Manage Jobs", "bi-briefcase"],
            ["applications", "Applications", "bi-file-earmark-text"],
            ["users", "Registered Users", "bi-people"]
        ]
        : [
            ["dashboard", "Dashboard", "bi-grid-1x2-fill"],
            ["jobs", "Browse Jobs", "bi-search"],
            ["applications", "My Applications", "bi-file-earmark-text"],
            ["profile", "My Profile", "bi-person"]
        ];

    const statistics = isAdmin
        ? [
            ["Job Listings", jobs.length, "bi-briefcase", "blue"],
            ["Applications", applications.length, "bi-file-earmark-text", "purple"],
            ["Registered Users", registeredUsers.length, "bi-people", "cyan"],
            ["Active Jobs", jobs.filter(job => job.is_active).length, "bi-check-circle", "green"]
        ]
        : [
            ["Available Jobs", jobs.length, "bi-briefcase", "blue"],
            ["My Applications", applications.length, "bi-file-earmark-text", "purple"],
            ["Shortlisted", applications.filter(item => item.status === "Shortlisted").length, "bi-person-check", "cyan"],
            ["Interviews", applications.filter(item =>
                ["Interview Scheduled", "Interview"].includes(item.status)
            ).length, "bi-people", "green"]
        ];

    return (
        <div className="app-layout">
            <aside className="sidebar">
                <div className="brand">
                    <div className="brand-icon"><i className="bi bi-briefcase-fill"></i></div>
                    <span>CareerTrack</span>
                </div>
                <div className="sidebar-label">{isAdmin ? "ADMIN" : "JOB SEEKER"}</div>
                <nav aria-label="Main navigation">
                    {navItems.map(([view, label, icon]) => (
                        <button
                            key={view}
                            type="button"
                            className={`nav-item ${activeView === view ? "active" : ""}`}
                            onClick={() => navigateTo(view)}
                        >
                            <i className={`bi ${icon}`}></i>
                            {label}
                        </button>
                    ))}
                </nav>
                <div className="sidebar-bottom">
                    <div className="profile">
                        <div className="avatar">{displayName.charAt(0).toUpperCase()}</div>
                        <div className="profile-details">
                            <strong>{displayName}</strong>
                            <small>{isAdmin ? "Administrator" : "Job Seeker"}</small>
                        </div>
                    </div>
                    <button className="nav-item logout-link" type="button" onClick={onLogout}>
                        <i className="bi bi-box-arrow-right"></i>
                        Logout
                    </button>
                </div>
            </aside>

            <main className="main-content careertrack-main">
                <header className="topbar">
                    <div>
                        <div className="breadcrumb-text">
                            CareerTrack / {navItems.find(([view]) => view === activeView)?.[1]}
                        </div>
                        <h4>{navItems.find(([view]) => view === activeView)?.[1]}</h4>
                    </div>
                    <button
                        className="refresh-btn"
                        type="button"
                        onClick={() => {
                            setLoading(true);
                            loadData();
                        }}
                        title="Refresh"
                    >
                        <i className="bi bi-arrow-clockwise"></i>
                        <span className="visually-hidden">Refresh data</span>
                    </button>
                </header>

                {error && <div className="alert alert-danger mt-3" role="alert">{error}</div>}
                {notice && <div className="alert alert-success mt-3" role="status">{notice}</div>}

                {loading ? (
                    <div className="empty-state">
                        <div className="spinner-border text-primary" role="status"></div>
                        <p>Loading CareerTrack…</p>
                    </div>
                ) : (
                    <>
                        {activeView === "dashboard" && (
                            <DashboardPage
                                displayName={displayName}
                                isAdmin={isAdmin}
                                statistics={statistics}
                                applications={applications}
                                jobs={jobs}
                                setActiveView={navigateTo}
                            />
                        )}
                        {activeView === "jobs" && (
                            isAdmin ? (
                                <ManageJobsPage
                                    jobs={filteredJobs}
                                    search={search}
                                    setSearch={setSearch}
                                    onAdd={() => openJobForm(null)}
                                    onEdit={openJobForm}
                                    onToggle={toggleJobStatus}
                                    onDelete={removeJob}
                                />
                            ) : (
                                <BrowseJobsPage
                                    jobs={filteredJobs}
                                    applications={applications}
                                    appliedJobIds={appliedJobIds}
                                    search={search}
                                    setSearch={setSearch}
                                    jobTypeFilter={jobTypeFilter}
                                    setJobTypeFilter={setJobTypeFilter}
                                    onApply={applyForJob}
                                />
                            )
                        )}
                        {activeView === "applications" && (
                            <MyApplicationsPage
                                applications={filteredApplications}
                                isAdmin={isAdmin}
                                search={search}
                                setSearch={setSearch}
                                statusFilter={statusFilter}
                                setStatusFilter={setStatusFilter}
                                onStatusChange={changeApplicationStatus}
                                onResumeDownload={handleResumeDownload}
                            />
                        )}
                        {activeView === "users" && isAdmin && (
                            <UsersPage users={registeredUsers} />
                        )}
                        {activeView === "profile" && !isAdmin && (
                            <ProfilePage
                                key={JSON.stringify(candidateProfile)}
                                user={user}
                                profile={candidateProfile}
                                onSave={saveCandidateProfile}
                                onResumeUpload={handleResumeUpload}
                            />
                        )}
                    </>
                )}
                <footer className="footer">© 2026 CareerTrack. Built with Django &amp; React.</footer>
            </main>

            {isAdmin && jobFormOpen && (
                <JobFormModal
                    job={jobForm}
                    isEditing={Boolean(editingJob)}
                    saving={savingJob}
                    onChange={handleJobFormChange}
                    onClose={() => {
                        setEditingJob(null);
                        setJobFormOpen(false);
                    }}
                    onSubmit={saveJob}
                />
            )}
        </div>
    );
}

export default App;
