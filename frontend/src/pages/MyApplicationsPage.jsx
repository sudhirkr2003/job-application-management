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
    onResumeDownload
}) {
    return (
        <section className="applications-section" id="applications">
            <div className="section-heading">
                <div>
                    <h4>{isAdmin ? "Applications received" : "My Applications"}</h4>
                    <p>
                        {isAdmin
                            ? "Review candidate profiles and manage each hiring stage."
                            : "Track each application from submission through the hiring decision."}
                    </p>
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
                    onResumeDownload={onResumeDownload}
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
    onResumeDownload
}) {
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
                            <Fragment key={application.id}>
                                <tr>
                                    {isAdmin && (
                                        <td>
                                            <strong>
                                                {application.candidate_snapshot?.first_name}{" "}
                                                {application.candidate_snapshot?.last_name}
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
                                </tr>
                                {isAdmin && (
                                    <tr>
                                        <td colSpan="6">
                                            <ApplicationAdminControls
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
                                        <td colSpan={isAdmin ? 6 : 5}>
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
            await onSubmit(application, {
                status,
                note,
                interview_at: interviewAt ? new Date(interviewAt).toISOString() : null,
                interview_details: interviewDetails,
                offer_letter_text: offerLetter
            });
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
            {["Interview Scheduled", "Interview"].includes(status) && (
                <>
                    <label>
                        Interview date and time
                        <input
                            type="datetime-local"
                            value={interviewAt}
                            onChange={event => setInterviewAt(event.target.value)}
                        />
                    </label>
                    <label className="wide">
                        Interview details / meeting instructions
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
