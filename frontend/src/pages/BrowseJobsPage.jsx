import { EDUCATION_LEVELS, JOB_TYPES } from "../constants";

function BrowseJobsPage({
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
                <div>
                    <h4>Explore job openings</h4>
                    <p>Apply once—CareerTrack uses your account details and resume.</p>
                </div>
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
                    const educationLabel = EDUCATION_LEVELS.find(
                        ([value]) => value === job.minimum_education
                    )?.[1];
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
                            <div className="job-eligibility">
                                <strong>Eligibility</strong>
                                <span>
                                    Education: {educationLabel || "Any"}
                                    {job.minimum_passing_year && ` · Passing year ${job.minimum_passing_year}+`}
                                    {job.maximum_passing_year && ` · Through ${job.maximum_passing_year}`}
                                </span>
                                <span>Experience: {job.minimum_experience_years || 0}+ years</span>
                                {job.required_skills?.length > 0 && (
                                    <span>Skills: {job.required_skills.join(", ")}</span>
                                )}
                                {job.eligibility_notes && <span>{job.eligibility_notes}</span>}
                            </div>
                            <p className="job-description">
                                {job.description || "Explore this opportunity and apply using your CareerTrack profile."}
                            </p>
                            {job.eligibility_reasons?.map(reason => (
                                <p className="eligibility-warning" key={reason}>{reason}</p>
                            ))}
                            <button
                                className="btn-primary-custom"
                                type="button"
                                disabled={hasApplied || job.is_eligible === false}
                                onClick={() => onApply(job)}
                            >
                                {hasApplied
                                    ? "Applied"
                                    : job.is_eligible === false
                                        ? "Not eligible yet"
                                        : "Apply Now"}
                            </button>
                        </article>
                    );
                })}
            </div>
            {jobs.length === 0 && (
                <div className="empty-state">
                    <i className="bi bi-search"></i>
                    <p>No matching jobs found.</p>
                </div>
            )}
            <span className="visually-hidden">{applications.length} applications tracked</span>
        </section>
    );
}

export default BrowseJobsPage;
