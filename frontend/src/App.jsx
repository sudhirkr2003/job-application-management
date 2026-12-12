import { useCallback, useEffect, useMemo, useState } from "react";
import {
    createApplication,
    createJob,
    deleteJob,
    getApplications,
    getJobs,
    getUsers,
    updateApplicationStatus,
    updateJob
} from "./api";

const STATUSES = ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"];
const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Temporary"];

const emptyJob = {
    title: "",
    company: "",
    location: "",
    description: "",
    salary: "",
    job_type: "",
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
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [jobTypeFilter, setJobTypeFilter] = useState("All");
    const [editingJob, setEditingJob] = useState(null);
    const [jobFormOpen, setJobFormOpen] = useState(false);
    const [jobForm, setJobForm] = useState(emptyJob);
    const [savingJob, setSavingJob] = useState(false);

    const requestDashboardData = useCallback(async () => {
        const requests = [
            getJobs(),
            getApplications(),
            isAdmin ? getUsers() : Promise.resolve({ data: [] })
        ];
        const [jobsResponse, applicationsResponse, usersResponse] =
            await Promise.all(requests);
        return {
            jobs: responseItems(jobsResponse.data),
            applications: responseItems(applicationsResponse.data),
            users: responseItems(usersResponse.data)
        };
    }, [isAdmin]);

    const loadData = useCallback(async () => {
        setError("");
        try {
            const data = await requestDashboardData();
            setJobs(data.jobs);
            setApplications(data.applications);
            setRegisteredUsers(data.users);
        } catch (requestError) {
            setError(errorMessage(
                requestError,
                "Unable to load CareerTrack data. Check that the backend is running."
            ));
        } finally {
            setLoading(false);
        }
    }, [requestDashboardData]);

    useEffect(() => {
        let isMounted = true;

        requestDashboardData()
            .then(data => {
                if (!isMounted) return;
                setJobs(data.jobs);
                setApplications(data.applications);
                setRegisteredUsers(data.users);
            })
            .catch(requestError => {
                if (isMounted) {
                    setError(errorMessage(
                        requestError,
                        "Unable to load CareerTrack data. Check that the backend is running."
                    ));
                }
            })
            .finally(() => {
                if (isMounted) setLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [requestDashboardData]);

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
                application.username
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
            await loadData();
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
            is_active: job.is_active
        } : { ...emptyJob });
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
            if (editingJob) {
                await updateJob(editingJob.id, jobForm);
                setNotice("Job listing updated.");
            } else {
                await createJob(jobForm);
                setNotice("Job listing created.");
            }
            setEditingJob(null);
            setJobFormOpen(false);
            await loadData();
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
            await loadData();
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
            await loadData();
        } catch (requestError) {
            setError(errorMessage(requestError, "Unable to delete the job listing."));
        }
    };

    const changeApplicationStatus = async (application, status) => {
        setError("");
        try {
            const response = await updateApplicationStatus(application.id, { status });
            setApplications(current =>
                current.map(item => item.id === application.id
                    ? { ...item, status: response.data.status }
                    : item)
            );
        } catch (requestError) {
            setError(errorMessage(requestError, "Unable to update application status."));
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
            ["Interviews", applications.filter(item => item.status === "Interview").length, "bi-people", "green"]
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
                            onClick={() => {
                                setActiveView(view);
                                setSearch("");
                                setError("");
                            }}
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
                            setError("");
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
                            <DashboardOverview
                                displayName={displayName}
                                isAdmin={isAdmin}
                                statistics={statistics}
                                applications={applications}
                                jobs={jobs}
                                setActiveView={setActiveView}
                            />
                        )}
                        {activeView === "jobs" && (
                            isAdmin ? (
                                <JobManagement
                                    jobs={filteredJobs}
                                    search={search}
                                    setSearch={setSearch}
                                    onAdd={() => openJobForm(null)}
                                    onEdit={openJobForm}
                                    onToggle={toggleJobStatus}
                                    onDelete={removeJob}
                                />
                            ) : (
                                <JobBrowser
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
                            <ApplicationsView
                                applications={filteredApplications}
                                isAdmin={isAdmin}
                                search={search}
                                setSearch={setSearch}
                                statusFilter={statusFilter}
                                setStatusFilter={setStatusFilter}
                                onStatusChange={changeApplicationStatus}
                            />
                        )}
                        {activeView === "users" && isAdmin && (
                            <UsersView users={registeredUsers} />
                        )}
                        {activeView === "profile" && !isAdmin && (
                            <ProfileView user={user} />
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

function DashboardOverview({ displayName, isAdmin, statistics, applications, jobs, setActiveView }) {
    const recentApplications = applications.slice(0, 5);

    return (
        <>
            <section className="welcome-section">
                <div>
                    <h2>{isAdmin ? "Admin Dashboard" : `Welcome back, ${displayName}!`}</h2>
                    <p>{isAdmin
                        ? "Manage job listings, applicants and registered users."
                        : "Explore opportunities and keep track of your applications."}
                    </p>
                </div>
            </section>

            <section className="stats-grid careertrack-stats">
                {statistics.map(([title, value, icon, color]) => (
                    <div className="stat-card" key={title}>
                        <div><p>{title}</p><h3>{value}</h3></div>
                        <div className={`stat-icon ${color}`}><i className={`bi ${icon}`}></i></div>
                    </div>
                ))}
            </section>

            {isAdmin ? (
                <section className="applications-section">
                    <div className="section-heading">
                        <div><h4>Admin workspace</h4><p>Choose an area to manage.</p></div>
                    </div>
                    <div className="quick-links">
                        <button type="button" onClick={() => setActiveView("jobs")}>
                            <i className="bi bi-briefcase"></i><span>Manage jobs</span>
                        </button>
                        <button type="button" onClick={() => setActiveView("applications")}>
                            <i className="bi bi-file-earmark-text"></i><span>Review applications</span>
                        </button>
                        <button type="button" onClick={() => setActiveView("users")}>
                            <i className="bi bi-people"></i><span>View users</span>
                        </button>
                    </div>
                </section>
            ) : (
                <>
                    <section className="applications-section">
                        <div className="section-heading">
                            <div>
                                <h4>Available Jobs</h4>
                                <p>Find a role that fits your next career move.</p>
                            </div>
                            <button
                                className="btn-primary-custom"
                                type="button"
                                onClick={() => setActiveView("jobs")}
                            >
                                Browse Jobs <i className="bi bi-arrow-right"></i>
                            </button>
                        </div>
                        <div className="dashboard-job-preview">
                            {jobs.slice(0, 3).map(job => (
                                <div key={job.id}>
                                    <strong>{job.title}</strong>
                                    <span>{job.company} · {job.location}</span>
                                </div>
                            ))}
                            {jobs.length === 0 && <p>No active job listings right now.</p>}
                        </div>
                    </section>
                    <section className="applications-section">
                        <div className="section-heading">
                            <div>
                                <h4>My Applications</h4>
                                <p>Latest updates on your applications.</p>
                            </div>
                            <button
                                className="btn-primary-custom"
                                type="button"
                                onClick={() => setActiveView("applications")}
                            >
                                Track Applications <i className="bi bi-arrow-right"></i>
                            </button>
                        </div>
                        {recentApplications.length ? (
                            <ApplicationTable
                                applications={recentApplications}
                                isAdmin={false}
                                onStatusChange={() => {}}
                            />
                        ) : (
                            <div className="empty-state compact-empty">
                                <i className="bi bi-folder2-open"></i>
                                <p>You have not applied to a job yet.</p>
                            </div>
                        )}
                    </section>
                </>
            )}
        </>
    );
}

function JobBrowser({
    jobs,
    applications,
    appliedJobIds,
    search,
    setSearch,
    jobTypeFilter,
    setJobTypeFilter,
    onApply
}) {
    return (
        <section className="applications-section">
            <div className="section-heading">
                <div><h4>Explore job openings</h4><p>Apply once—CareerTrack uses your account details.</p></div>
            </div>
            <div className="toolbar">
                <label className="search-box">
                    <i className="bi bi-search"></i>
                    <input
                        aria-label="Search jobs"
                        value={search}
                        onChange={event => setSearch(event.target.value)}
                        placeholder="Search title, company or location..."
                    />
                </label>
                <select
                    className="filter-select"
                    aria-label="Filter by job type"
                    value={jobTypeFilter}
                    onChange={event => setJobTypeFilter(event.target.value)}
                >
                    <option value="All">All job types</option>
                    {JOB_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                </select>
            </div>
            <div className="job-card-grid">
                {jobs.map(job => {
                    const hasApplied = appliedJobIds.has(job.id);
                    return (
                        <article className="job-card" key={job.id}>
                            <div className="job-card-heading">
                                <div className="company-avatar">{job.company.charAt(0).toUpperCase()}</div>
                                <span className="job-status-active">Active</span>
                            </div>
                            <h3>{job.title}</h3>
                            <p className="job-company">{job.company} · {job.location}</p>
                            <div className="job-tags">
                                {job.job_type && <span>{job.job_type}</span>}
                                {job.salary && <span>{job.salary}</span>}
                            </div>
                            <p className="job-description">
                                {job.description || "Explore this opportunity and apply using your CareerTrack profile."}
                            </p>
                            <button
                                className="btn-primary-custom"
                                type="button"
                                disabled={hasApplied}
                                onClick={() => onApply(job)}
                            >
                                {hasApplied ? "Applied" : "Apply Now"}
                            </button>
                        </article>
                    );
                })}
            </div>
            {jobs.length === 0 && <div className="empty-state"><i className="bi bi-search"></i><p>No matching jobs found.</p></div>}
            <span className="visually-hidden">{applications.length} applications tracked</span>
        </section>
    );
}

function JobManagement({ jobs, search, setSearch, onAdd, onEdit, onToggle, onDelete }) {
    return (
        <section className="applications-section">
            <div className="section-heading">
                <div><h4>Manage job listings</h4><p>Create, update and control visibility of jobs.</p></div>
                <button className="btn-primary-custom" type="button" onClick={onAdd}>
                    <i className="bi bi-plus-lg"></i> Add Job
                </button>
            </div>
            <div className="toolbar">
                <label className="search-box">
                    <i className="bi bi-search"></i>
                    <input
                        aria-label="Search job listings"
                        value={search}
                        onChange={event => setSearch(event.target.value)}
                        placeholder="Search title, company or location..."
                    />
                </label>
            </div>
            <div className="table-responsive">
                <table className="table application-table">
                    <thead><tr><th>JOB</th><th>LOCATION</th><th>TYPE</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
                    <tbody>
                        {jobs.map(job => (
                            <tr key={job.id}>
                                <td><strong>{job.title}</strong><small className="table-subtext">{job.company}</small></td>
                                <td>{job.location}</td>
                                <td>{job.job_type || "—"}</td>
                                <td><span className={`status-badge ${job.is_active ? "selected" : "rejected"}`}>{job.is_active ? "Active" : "Inactive"}</span></td>
                                <td>
                                    <div className="admin-actions">
                                        <button className="action-btn edit" type="button" onClick={() => onEdit(job)} aria-label={`Edit ${job.title}`}><i className="bi bi-pencil-square"></i></button>
                                        <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => onToggle(job)}>{job.is_active ? "Deactivate" : "Activate"}</button>
                                        <button className="action-btn delete" type="button" onClick={() => onDelete(job)} aria-label={`Delete ${job.title}`}><i className="bi bi-trash3"></i></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {jobs.length === 0 && <div className="empty-state"><i className="bi bi-briefcase"></i><p>No job listings match your search.</p></div>}
        </section>
    );
}

function ApplicationsView({
    applications,
    isAdmin,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    onStatusChange
}) {
    return (
        <section className="applications-section" id="applications">
            <div className="section-heading">
                <div>
                    <h4>{isAdmin ? "Applications received" : "My Applications"}</h4>
                    <p>{isAdmin ? "Review applicants and update their status." : "Track each application from submission to decision."}</p>
                </div>
            </div>
            <div className="toolbar">
                <label className="search-box">
                    <i className="bi bi-search"></i>
                    <input
                        aria-label="Search applications"
                        value={search}
                        onChange={event => setSearch(event.target.value)}
                        placeholder={isAdmin ? "Search job or applicant..." : "Search company, role or location..."}
                    />
                </label>
                <select
                    className="filter-select"
                    aria-label="Filter by application status"
                    value={statusFilter}
                    onChange={event => setStatusFilter(event.target.value)}
                >
                    <option value="All">All statuses</option>
                    {STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
                </select>
            </div>
            {applications.length ? (
                <ApplicationTable
                    applications={applications}
                    isAdmin={isAdmin}
                    onStatusChange={onStatusChange}
                />
            ) : (
                <div className="empty-state">
                    <i className="bi bi-folder2-open"></i>
                    <h5>No applications found</h5>
                    <p>{isAdmin ? "Applications will appear here when job seekers apply." : "Apply to a job to start tracking your progress."}</p>
                </div>
            )}
            <div className="table-footer">Showing {applications.length} applications</div>
        </section>
    );
}

function ApplicationTable({ applications, isAdmin, onStatusChange }) {
    return (
        <div className="table-responsive">
            <table className="table application-table">
                <thead>
                    <tr>
                        {isAdmin && <th>APPLICANT</th>}
                        <th>JOB</th><th>COMPANY</th><th>LOCATION</th><th>APPLIED</th><th>STATUS</th>
                    </tr>
                </thead>
                <tbody>
                    {applications.map(application => {
                        const job = application.job || {};
                        return (
                            <tr key={application.id}>
                                {isAdmin && <td>{application.username || `User ${application.user_id}`}</td>}
                                <td><strong>{job.title || "Listing removed"}</strong></td>
                                <td>{job.company || "—"}</td>
                                <td>{job.location || "—"}</td>
                                <td>{application.applied_at ? new Date(application.applied_at).toLocaleDateString() : "—"}</td>
                                <td>
                                    {isAdmin ? (
                                        <select
                                            className="status-select"
                                            aria-label={`Status for application ${application.id}`}
                                            value={application.status}
                                            onChange={event => onStatusChange(application, event.target.value)}
                                        >
                                            {STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
                                        </select>
                                    ) : (
                                        <span className={`status-badge ${application.status.toLowerCase()}`}>
                                            {application.status}
                                        </span>
                                    )}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

function UsersView({ users }) {
    return (
        <section className="applications-section">
            <div className="section-heading">
                <div><h4>Registered users</h4><p>Accounts are created through public job-seeker registration.</p></div>
            </div>
            <div className="table-responsive">
                <table className="table application-table">
                    <thead><tr><th>USERNAME</th><th>NAME</th><th>EMAIL</th><th>ROLE</th><th>JOINED</th></tr></thead>
                    <tbody>
                        {users.map(item => (
                            <tr key={item.id}>
                                <td>{item.username}</td>
                                <td>{`${item.first_name} ${item.last_name}`.trim() || "—"}</td>
                                <td>{item.email || "—"}</td>
                                <td>{item.is_staff ? "Admin" : "Job seeker"}</td>
                                <td>{new Date(item.date_joined).toLocaleDateString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {users.length === 0 && <div className="empty-state"><i className="bi bi-people"></i><p>No registered users yet.</p></div>}
        </section>
    );
}

function ProfileView({ user }) {
    return (
        <section className="applications-section profile-card">
            <div className="section-heading">
                <div><h4>My Profile</h4><p>Your registered account details.</p></div>
            </div>
            <dl className="profile-data">
                <div><dt>Username</dt><dd>{user.username}</dd></div>
                <div><dt>Email</dt><dd>{user.email || "Not provided"}</dd></div>
                <div><dt>First name</dt><dd>{user.first_name || "Not provided"}</dd></div>
                <div><dt>Last name</dt><dd>{user.last_name || "Not provided"}</dd></div>
            </dl>
        </section>
    );
}

function JobFormModal({ job, isEditing, saving, onChange, onClose, onSubmit }) {
    return (
        <div className="modal-backdrop-custom" role="presentation" onMouseDown={event => {
            if (event.target === event.currentTarget) onClose();
        }}>
            <div className="application-modal" role="dialog" aria-modal="true" aria-labelledby="job-form-title">
                <div className="modal-header-custom">
                    <div>
                        <h4 id="job-form-title">{isEditing ? "Edit job listing" : "Add job listing"}</h4>
                        <p>Listings are public when activated.</p>
                    </div>
                    <button className="close-btn" type="button" onClick={onClose} aria-label="Close form">
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>
                <form onSubmit={onSubmit}>
                    <div className="form-grid">
                        <div className="form-group-custom">
                            <label htmlFor="job-title">Job title *</label>
                            <input id="job-title" name="title" value={job.title} onChange={onChange} required maxLength={150} />
                        </div>
                        <div className="form-group-custom">
                            <label htmlFor="job-company">Company *</label>
                            <input id="job-company" name="company" value={job.company} onChange={onChange} required maxLength={150} />
                        </div>
                        <div className="form-group-custom">
                            <label htmlFor="job-location">Location *</label>
                            <input id="job-location" name="location" value={job.location} onChange={onChange} required maxLength={100} />
                        </div>
                        <div className="form-group-custom">
                            <label htmlFor="job-type">Job type</label>
                            <select id="job-type" name="job_type" value={job.job_type} onChange={onChange}>
                                <option value="">Not specified</option>
                                {JOB_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                            </select>
                        </div>
                        <div className="form-group-custom full-width">
                            <label htmlFor="job-salary">Salary</label>
                            <input id="job-salary" name="salary" value={job.salary} onChange={onChange} maxLength={100} placeholder="Optional" />
                        </div>
                        <div className="form-group-custom full-width">
                            <label htmlFor="job-description">Description</label>
                            <textarea id="job-description" name="description" rows="4" value={job.description} onChange={onChange} />
                        </div>
                        <label className="job-active-toggle">
                            <input type="checkbox" name="is_active" checked={job.is_active} onChange={onChange} />
                            Listing is active and visible to job seekers
                        </label>
                    </div>
                    <div className="modal-actions">
                        <button className="btn-cancel" type="button" onClick={onClose}>Cancel</button>
                        <button className="btn-primary-custom" type="submit" disabled={saving}>
                            {saving ? "Saving…" : isEditing ? "Save Changes" : "Create Job"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default App;
