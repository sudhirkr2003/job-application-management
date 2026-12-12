function ManageJobsPage({
    jobs,
    applicantCounts,
    search,
    setSearch,
    onAdd,
    onEdit,
    onToggle,
    onDelete,
    onViewApplicants
}) {
    return (
        <section className="applications-section">
            <div className="section-heading">
                <div>
                    <h4>Manage job listings</h4>
                    <p>Create, update and control visibility of jobs.</p>
                </div>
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
                    <thead>
                        <tr>
                            <th>JOB</th><th>LOCATION</th><th>TYPE</th><th>STATUS</th>
                            <th>APPLICANTS</th><th>ACTIONS</th>
                        </tr>
                    </thead>
                    <tbody>
                        {jobs.map(job => (
                            <tr key={job.id}>
                                <td>
                                    <strong>{job.title}</strong>
                                    <small className="table-subtext">{job.company}</small>
                                </td>
                                <td>{job.location}</td>
                                <td>{job.job_type || "—"}</td>
                                <td>
                                    <span className={`status-badge ${job.is_active ? "selected" : "rejected"}`}>
                                        {job.is_active ? "Active" : "Inactive"}
                                    </span>
                                </td>
                                <td>
                                    <button
                                        className="btn btn-sm btn-outline-primary"
                                        type="button"
                                        onClick={() => onViewApplicants(job)}
                                    >
                                        See applicants ({applicantCounts.get(job.id) || 0})
                                    </button>
                                </td>
                                <td>
                                    <div className="admin-actions">
                                        <button
                                            className="action-btn edit"
                                            type="button"
                                            onClick={() => onEdit(job)}
                                            aria-label={`Edit ${job.title}`}
                                        >
                                            <i className="bi bi-pencil-square"></i>
                                        </button>
                                        <button
                                            className="btn btn-sm btn-outline-secondary"
                                            type="button"
                                            onClick={() => onToggle(job)}
                                        >
                                            {job.is_active ? "Deactivate" : "Activate"}
                                        </button>
                                        <button
                                            className="action-btn delete"
                                            type="button"
                                            onClick={() => onDelete(job)}
                                            aria-label={`Delete ${job.title}`}
                                        >
                                            <i className="bi bi-trash3"></i>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {jobs.length === 0 && (
                <div className="empty-state">
                    <i className="bi bi-briefcase"></i>
                    <p>No job listings match your search.</p>
                </div>
            )}
        </section>
    );
}

export default ManageJobsPage;
