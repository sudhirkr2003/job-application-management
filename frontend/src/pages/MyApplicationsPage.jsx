import { Fragment, useState } from "react";

import { STATUSES } from "../constants";

function MyApplicationsPage({
    applications,
    isAdmin,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    onStatusChange,
    onResumeDownload,
    expandedApplicationId,
    onToggleReview,
    selectedJobTitle,
    onClearJobFilter
}) {
    return (
        <section className="applications-section" id="applications">
            <div className="section-heading">
                <div>
                    <h4>{isAdmin ? "Applications received" : "My Applications"}</h4>
                    <p>
                        {selectedJobTitle
                            ? `Applicants for ${selectedJobTitle}. Review each candidate and manage their hiring stage.`
                            : isAdmin
                            ? "Review candidate profiles and manage each hiring stage."
                            : "Track each application from submission through the hiring decision."}
                    </p>
                </div>
                {selectedJobTitle && (
                    <button className="btn-cancel" type="button" onClick={onClearJobFilter}>
                        Show all applications
                    </button>
                )}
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
                    onResumeDownload={onResumeDownload}
                    expandedApplicationId={expandedApplicationId}
                    onToggleReview={onToggleReview}
                />
            ) : (
                <div className="empty-state">
                    <i className="bi bi-folder2-open"></i>
                    <h5>No applications found</h5>
                    <p>
                        {isAdmin
                            ? "Applications will appear here when candidates apply."
                            : "Apply to a job to start tracking your progress."}
                    </p>
                </div>
            )}
            <div className="table-footer">Showing {applications.length} applications</div>
        </section>
    );
}

function ApplicationTable({
    applications,
    isAdmin,
    onStatusChange,
    onResumeDownload,
    expandedApplicationId,
    onToggleReview
}) {
    return (
        <div className="table-responsive">
            <table className="table application-table">
                <thead>
                    <tr>
                        {isAdmin && <th>APPLICANT</th>}
                        <th>JOB</th><th>COMPANY</th><th>LOCATION</th><th>APPLIED</th><th>STATUS</th>
                        {isAdmin && <th>ACTION</th>}
                    </tr>
                </thead>
                <tbody>
                    {applications.map(application => {
                        const job = application.job || {};
                        return (
                            <Fragment key={application.id}>
                                <tr>
                                    {isAdmin && (
                                        <td>
                                            <strong>
                                                {[
                                                    application.candidate_snapshot?.first_name,
                                                    application.candidate_snapshot?.last_name
                                                ].filter(Boolean).join(" ")
                                                    || application.username
                                                    || application.candidate_snapshot?.email
                                                    || "Job seeker"}
                                            </strong>
                                            <small className="table-subtext">
                                                {application.candidate_snapshot?.email || application.username}
                                            </small>
                                            <small className="table-subtext">
                                                {application.candidate_snapshot?.education_level || "Education not available"}
                                                {application.candidate_snapshot?.institution
                                                    ? ` · ${application.candidate_snapshot.institution}`
                                                    : ""}
                                            </small>
                                        </td>
                                    )}
                                    <td><strong>{job.title || "Listing removed"}</strong></td>
                                    <td>{job.company || "—"}</td>
                                    <td>{job.location || "—"}</td>
                                    <td>
                                        {application.applied_at
                                            ? new Date(application.applied_at).toLocaleDateString()
                                            : "—"}
                                    </td>
                                    <td>
                                        <span className={`status-badge ${application.status.toLowerCase().replace(/\s+/g, "-")}`}>
                                            {application.status}
                                        </span>
                                    </td>
                                    {isAdmin && (
                                        <td>
                                            <button
                                                className="btn btn-sm btn-outline-primary"
                                                type="button"
                                                aria-expanded={expandedApplicationId === application.id}
                                                onClick={() => onToggleReview(application.id)}
                                            >
                                                {expandedApplicationId === application.id
                                                    ? "Close"
                                                    : "Manage"}
                                            </button>
                                        </td>
                                    )}
                                </tr>
                                {isAdmin && expandedApplicationId === application.id && (
                                    <tr>
                                        <td colSpan="7">
                                            <ApplicationAdminControls
                                                key={`${application.id}-${application.status}`}
                                                application={application}
                                                onSubmit={onStatusChange}
                                                onDownloadResume={onResumeDownload}
                                            />
                                        </td>
                                    </tr>
                                )}
                                {!isAdmin && application.offer_letter_text && (
                                    <tr>
                                        <td colSpan="5">
                                            <div className="offer-letter">
                                                <strong>Offer letter</strong>
                                                <p>{application.offer_letter_text}</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                                {application.history?.length > 0 && (
                                    <tr>
                                        <td colSpan={isAdmin ? 7 : 5}>
                                            <ol className="application-timeline">
                                                {application.history.map((entry, index) => (
                                                    <li key={`${application.id}-${index}`}>
                                                        <strong>{entry.status}</strong>
                                                        <span>{new Date(entry.created_at).toLocaleString()}</span>
                                                        {entry.note && <p>{entry.note}</p>}
                                                    </li>
                                                ))}
                                            </ol>
                                        </td>
                                    </tr>
                                )}
                            </Fragment>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

function ApplicationAdminControls({ application, onSubmit, onDownloadResume }) {
    const [status, setStatus] = useState(application.status);
    const [note, setNote] = useState("");
    const [interviewAt, setInterviewAt] = useState(
        application.interview_at
            ? new Date(application.interview_at).toISOString().slice(0, 16)
            : ""
    );
    const [interviewDetails, setInterviewDetails] = useState(
        application.interview_details || ""
    );
    const [offerLetter, setOfferLetter] = useState(application.offer_letter_text || "");
    const [saving, setSaving] = useState(false);

    const submit = async event => {
        event.preventDefault();
        setSaving(true);
        try {
            const review = { status };
            if (note.trim()) review.note = note.trim();

            if ([
                "Round 1 Scheduled",
                "Round 2 Scheduled",
                "Interview Scheduled",
                "Interview"
            ].includes(status)) {
                if (interviewAt) {
                    review.interview_at = new Date(interviewAt).toISOString();
                }
                if (interviewDetails.trim()) {
                    review.interview_details = interviewDetails.trim();
                }
            }

            if (["Offer Extended", "Offer Accepted"].includes(status) && offerLetter.trim()) {
                review.offer_letter_text = offerLetter.trim();
            }
            await onSubmit(application, review);
        } finally {
            setSaving(false);
        }
    };

    return (
        <form className="application-review-form" onSubmit={submit}>
            <label>
                Status
                <select value={status} onChange={event => setStatus(event.target.value)}>
                    {STATUSES.map(value => <option key={value} value={value}>{value}</option>)}
                </select>
            </label>
            {[
                "Round 1 Scheduled",
                "Round 2 Scheduled",
                "Interview Scheduled",
                "Interview"
            ].includes(status) && (
                <>
                    <label>
                        Round / interview date and time
                        <input
                            type="datetime-local"
                            value={interviewAt}
                            onChange={event => setInterviewAt(event.target.value)}
                        />
                    </label>
                    <label className="wide">
                        Round / interview details and meeting instructions
                        <textarea
                            rows="2"
                            value={interviewDetails}
                            onChange={event => setInterviewDetails(event.target.value)}
                        />
                    </label>
                </>
            )}
            {["Offer Extended", "Offer Accepted"].includes(status) && (
                <label className="wide">
                    Offer letter details
                    <textarea
                        rows="3"
                        value={offerLetter}
                        onChange={event => setOfferLetter(event.target.value)}
                    />
                </label>
            )}
            <label className="wide">
                Update note (visible in status history)
                <input value={note} onChange={event => setNote(event.target.value)} />
            </label>
            <div className="resume-review">
                {application.resume_available ? (
                    <button
                        className="btn-cancel"
                        type="button"
                        onClick={() => onDownloadResume(application)}
                    >
                        <i className="bi bi-download"></i> Download resume
                    </button>
                ) : (
                    <span>No resume attached</span>
                )}
            </div>
            <button className="btn-primary-custom" type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save review"}
            </button>
        </form>
    );
}

export default MyApplicationsPage;
