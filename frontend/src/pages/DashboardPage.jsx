function DashboardPage({
    displayName,
    isAdmin,
    statistics,
    applications,
    jobs,
    setActiveView
}) {
    const recentApplications = applications.slice(0, 5);

    return (
        <>
            <section className="welcome-section">
                <div>
                    <h2>{isAdmin ? "Admin Dashboard" : `Welcome back, ${displayName}!`}</h2>
                    <p>
                        {isAdmin
                            ? "Manage listings, review candidate applications, and track hiring."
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
                            <div className="table-responsive">
                                <table className="table application-table">
                                    <thead><tr><th>JOB</th><th>COMPANY</th><th>STATUS</th></tr></thead>
                                    <tbody>
                                        {recentApplications.map(application => (
                                            <tr key={application.id}>
                                                <td>{application.job?.title || "Listing removed"}</td>
                                                <td>{application.job?.company || "—"}</td>
                                                <td>
                                                    <span className={`status-badge ${application.status.toLowerCase().replace(/\s+/g, "-")}`}>
                                                        {application.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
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

export default DashboardPage;
