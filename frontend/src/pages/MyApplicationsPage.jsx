import { Fragment, useEffect, useState } from "react";

import { STATUSES } from "../constants";
import RequiredMark from "../components/RequiredMark";

const SCHEDULED_STATUSES = [
    "Round 1 Scheduled",
    "Round 2 Scheduled",
    "Interview Scheduled"
];

function MyApplicationsPage({
    applications,
    isAdmin,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    onStatusChange,
    onResumeDownload,
    selectedJobTitle,
    onClearJobFilter
}) {
    const [reviewingApplicationId, setReviewingApplicationId] = useState(null);
    const reviewingApplication = applications.find(
        application => application.id === reviewingApplicationId
    );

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
                    onReview={setReviewingApplicationId}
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
            {isAdmin && reviewingApplication && (
                <ApplicationReviewModal
                    application={reviewingApplication}
                    onClose={() => setReviewingApplicationId(null)}
                    onStatusChange={onStatusChange}
                    onResumeDownload={onResumeDownload}
                />
            )}
        </section>
    );
}

function ApplicationTable({ applications, isAdmin, onReview }) {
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
                        const isScheduled = SCHEDULED_STATUSES.includes(application.status);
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
                                                className="btn-primary-custom review-action"
                                                type="button"
                                                onClick={() => onReview(application.id)}
                                            >
                                                <i className="bi bi-clipboard2-check"></i>
                                                Review
                                            </button>
                                        </td>
                                    )}
                                </tr>
                                {!isAdmin && isScheduled && (
                                    application.interview_at
                                    || application.meeting_url
                                    || application.interview_address
                                    || application.interview_details
                                ) && (
                                    <tr>
                                        <td colSpan="5">
                                            <div className="interview-schedule">
                                                <strong>{application.status} details</strong>
                                                {application.interview_at && (
                                                    <p>
                                                        <strong>Date and time:</strong>{" "}
                                                        {new Date(application.interview_at).toLocaleString()}
                                                    </p>
                                                )}
                                                <p>
                                                    <strong>Format:</strong>{" "}
                                                    {application.interview_mode === "virtual"
                                                        ? "Virtual"
                                                        : application.interview_mode === "in_person"
                                                        ? "In person"
                                                        : "Not specified"}
                                                </p>
                                                {application.interview_mode === "virtual"
                                                    && application.meeting_url && (
                                                        <a
                                                            href={application.meeting_url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                        >
                                                            Join virtual interview
                                                        </a>
                                                    )}
                                                {application.interview_mode === "in_person"
                                                    && application.interview_address && (
                                                        <p>
                                                            <strong>Address:</strong>{" "}
                                                            {application.interview_address}
                                                        </p>
                                                    )}
                                                {application.interview_details && (
                                                    <p>
                                                        <strong>Additional details:</strong>{" "}
                                                        {application.interview_details}
                                                    </p>
                                                )}
                                            </div>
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
                                {!isAdmin && application.history?.length > 0 && (
                                    <tr>
                                        <td colSpan="5">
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

function ApplicationReviewModal({
    application,
    onClose,
    onStatusChange,
    onResumeDownload
}) {
    useEffect(() => {
        const handleKeyDown = event => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onClose]);

    const snapshot = application.candidate_snapshot || {};
    const applicantName = [
        snapshot.first_name,
        snapshot.last_name
    ].filter(Boolean).join(" ") || application.username || "Job seeker";
    const job = application.job || {};

    return (
        <div
            className="modal-backdrop-custom"
            role="presentation"
            onMouseDown={event => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <section
                className="application-review-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="application-review-title"
            >
                <div className="modal-header-custom">
                    <div>
                        <span className="review-modal-eyebrow">APPLICATION REVIEW</span>
                        <h4 id="application-review-title">Review applicant</h4>
                        <p>{job.title || "Listing removed"} · {job.company || "Company unavailable"}</p>
                    </div>
                    <button
                        className="close-btn"
                        type="button"
                        onClick={onClose}
                        aria-label="Close application review"
                    >
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>

                <div className="review-candidate-summary">
                    <div className="review-candidate-avatar">
                        {applicantName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <strong>{applicantName}</strong>
                        <span>{snapshot.email || application.username || "Email unavailable"}</span>
                    </div>
                </div>

                <div className="review-details-grid">
                    <div>
                        <span>Education</span>
                        <strong>
                            {snapshot.education_level || "Not recorded"}
                            {snapshot.institution ? ` · ${snapshot.institution}` : ""}
                        </strong>
                    </div>
                    <div>
                        <span>Skills</span>
                        <strong>
                            {snapshot.skills?.length ? snapshot.skills.join(", ") : "Not recorded"}
                        </strong>
                    </div>
                    <div>
                        <span>Applied</span>
                        <strong>
                            {application.applied_at
                                ? new Date(application.applied_at).toLocaleDateString()
                                : "Date unavailable"}
                        </strong>
                    </div>
                    <div>
                        <span>Current status</span>
                        <strong>{application.status}</strong>
                    </div>
                    {application.interview_mode && (
                        <div>
                            <span>Interview format</span>
                            <strong>
                                {application.interview_mode === "virtual" ? "Virtual" : "In person"}
                            </strong>
                        </div>
                    )}
                    {application.meeting_url && (
                        <div>
                            <span>Meeting URL</span>
                            <strong>
                                <a href={application.meeting_url} target="_blank" rel="noopener noreferrer">
                                    Open meeting link
                                </a>
                            </strong>
                        </div>
                    )}
                    {application.interview_address && (
                        <div>
                            <span>Interview address</span>
                            <strong>{application.interview_address}</strong>
                        </div>
                    )}
                </div>

                <ApplicationAdminControls
                    key={`${application.id}-${application.status}`}
                    application={application}
                    onSubmit={onStatusChange}
                    onDownloadResume={onResumeDownload}
                    onCancel={onClose}
                />

                {application.history?.length > 0 && (
                    <section className="review-history">
                        <h5>Status history</h5>
                        <ol className="application-timeline">
                            {application.history.map((entry, index) => (
                                <li key={`${application.id}-${index}`}>
                                    <strong>{entry.status}</strong>
                                    <span>{new Date(entry.created_at).toLocaleString()}</span>
                                    {entry.note && <p>{entry.note}</p>}
                                </li>
                            ))}
                        </ol>
                    </section>
                )}
            </section>
        </div>
    );
}

function ApplicationAdminControls({
    application,
    onSubmit,
    onDownloadResume,
    onCancel
}) {
    const [status, setStatus] = useState(application.status);
    const [note, setNote] = useState("");
    const [interviewAt, setInterviewAt] = useState(() => {
        if (!application.interview_at) return "";
        const date = new Date(application.interview_at);
        const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
        return localDate.toISOString().slice(0, 16);
    });
    const [interviewDetails, setInterviewDetails] = useState(
        application.interview_details || ""
    );
    const [interviewMode, setInterviewMode] = useState(
        application.interview_mode || ""
    );
    const [meetingUrl, setMeetingUrl] = useState(application.meeting_url || "");
    const [interviewAddress, setInterviewAddress] = useState(
        application.interview_address || ""
    );
    const [offerLetter, setOfferLetter] = useState(application.offer_letter_text || "");
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState("");
    const isOfferExtended = status === "Offer Extended";
    const isScheduledStage = SCHEDULED_STATUSES.includes(status);
    const supportsScheduleDetails = [
        "Round 1 Scheduled",
        "Round 2 Scheduled",
        "Interview Scheduled",
        "Interview"
    ].includes(status);

    const submit = async event => {
        event.preventDefault();
        if (
            isScheduledStage
            && (
                !interviewAt
                || !interviewMode
                || (interviewMode === "virtual" && !meetingUrl.trim())
                || (interviewMode === "in_person" && !interviewAddress.trim())
            )
            || (isOfferExtended && !offerLetter.trim())
        ) {
            return;
        }
        setSaving(true);
        setSaveError("");
        try {
            const review = { status };
            if (note.trim()) review.note = note.trim();

            if (supportsScheduleDetails) {
                if (interviewAt) {
                    review.interview_at = new Date(interviewAt).toISOString();
                }
                if (interviewMode) {
                    review.interview_mode = interviewMode;
                    review.meeting_url = interviewMode === "virtual"
                        ? meetingUrl.trim()
                        : "";
                    review.interview_address = interviewMode === "in_person"
                        ? interviewAddress.trim()
                        : "";
                }
                if (interviewDetails.trim()) {
                    review.interview_details = interviewDetails.trim();
                }
            }

            if (isOfferExtended) {
                review.offer_letter_text = offerLetter.trim();
            } else if (status === "Offer Accepted" && offerLetter.trim()) {
                review.offer_letter_text = offerLetter.trim();
            }
            const result = await onSubmit(application, review);
            if (result?.success) {
                onCancel();
            } else {
                setSaveError(
                    result?.message || "Unable to update application status."
                );
            }
        } finally {
            setSaving(false);
        }
    };

    return (
        <form className="application-review-form review-modal-form" onSubmit={submit}>
            <p className="required-field-note">
                Fields marked <RequiredMark /> are required.
            </p>
            <div className="review-form-section">
                <h5>Hiring stage</h5>
                <label>
                    Application status <RequiredMark />
                    <select required value={status} onChange={event => setStatus(event.target.value)}>
                        {STATUSES.map(value => <option key={value} value={value}>{value}</option>)}
                    </select>
                </label>
            </div>
            {supportsScheduleDetails && (
                <div className="review-form-section">
                    <h5>Round / interview schedule</h5>
                    <div className="review-form-grid">
                        <label>
                            Date and time {isScheduledStage && <RequiredMark />}
                            <input
                                type="datetime-local"
                                value={interviewAt}
                                required={isScheduledStage}
                                onChange={event => setInterviewAt(event.target.value)}
                            />
                        </label>
                        <label>
                            Interview format {isScheduledStage && <RequiredMark />}
                            <select
                                value={interviewMode}
                                required={isScheduledStage}
                                onChange={event => setInterviewMode(event.target.value)}
                            >
                                <option value="">Choose a format</option>
                                <option value="virtual">Virtual</option>
                                <option value="in_person">In person</option>
                            </select>
                        </label>
                        {interviewMode === "virtual" && (
                            <label>
                                Meeting URL {isScheduledStage && <RequiredMark />}
                                <input
                                    type="url"
                                    value={meetingUrl}
                                    required={isScheduledStage}
                                    onChange={event => setMeetingUrl(event.target.value)}
                                    placeholder="https://..."
                                />
                            </label>
                        )}
                        {interviewMode === "in_person" && (
                            <label>
                                Interview address {isScheduledStage && <RequiredMark />}
                                <textarea
                                    rows="2"
                                    value={interviewAddress}
                                    required={isScheduledStage}
                                    onChange={event => setInterviewAddress(event.target.value)}
                                    placeholder="Enter the full interview venue address"
                                />
                            </label>
                        )}
                        <label>
                            Additional meeting details
                            <textarea
                                rows="2"
                                value={interviewDetails}
                                onChange={event => setInterviewDetails(event.target.value)}
                                placeholder="Add instructions or other details for the candidate"
                            />
                        </label>
                    </div>
                </div>
            )}
            {["Offer Extended", "Offer Accepted"].includes(status) && (
                <div className="review-form-section">
                    <h5>Offer details</h5>
                    <label>
                        Offer letter {isOfferExtended && <RequiredMark />}
                        <textarea
                            rows="4"
                            value={offerLetter}
                            required={isOfferExtended}
                            onChange={event => setOfferLetter(event.target.value)}
                            placeholder="Enter the offer details to share with the candidate"
                        />
                    </label>
                </div>
            )}
            {saveError && <div className="alert alert-danger mt-3" role="alert">{saveError}</div>}
            <div className="review-form-section">
                <h5>Candidate communication</h5>
                <label>
                    Update note <span className="label-hint">(optional, visible to the candidate)</span>
                    <textarea
                        rows="2"
                        value={note}
                        onChange={event => setNote(event.target.value)}
                        placeholder="Share a brief update about this decision"
                    />
                </label>
            </div>
            <div className="review-form-footer">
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
                        <span>No resume was attached to this application.</span>
                    )}
                </div>
                <div className="review-form-actions">
                    <button className="btn-cancel" type="button" onClick={onCancel}>
                        Cancel
                    </button>
                    <button className="btn-primary-custom" type="submit" disabled={saving}>
                        {saving ? "Saving…" : "Save review"}
                    </button>
                </div>
            </div>
        </form>
    );
}

export default MyApplicationsPage;
