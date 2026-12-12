import { EDUCATION_LEVELS, JOB_TYPES } from "../constants";
import RequiredMark from "./RequiredMark";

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
                    <p className="required-field-note">
                        Fields marked <RequiredMark /> are required.
                    </p>
                    <div className="form-grid">
                        <div className="form-group-custom">
                            <label htmlFor="job-title">Job title <RequiredMark /></label>
                            <input id="job-title" name="title" value={job.title} onChange={onChange} required maxLength={150} />
                        </div>
                        <div className="form-group-custom">
                            <label htmlFor="job-company">Company <RequiredMark /></label>
                            <input id="job-company" name="company" value={job.company} onChange={onChange} required maxLength={150} />
                        </div>
                        <div className="form-group-custom">
                            <label htmlFor="job-location">Location <RequiredMark /></label>
                            <input id="job-location" name="location" value={job.location} onChange={onChange} required maxLength={100} />
                        </div>
                        <div className="form-group-custom">
                            <label htmlFor="job-type">Job type (optional)</label>
                            <select id="job-type" name="job_type" value={job.job_type} onChange={onChange}>
                                <option value="">Not specified</option>
                                {JOB_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                            </select>
                        </div>
                        <div className="form-group-custom full-width">
                            <label htmlFor="job-salary">Salary (optional)</label>
                            <input id="job-salary" name="salary" value={job.salary} onChange={onChange} maxLength={100} placeholder="e.g. 8-12 LPA" />
                        </div>
                        <div className="form-group-custom">
                            <label htmlFor="job-minimum-education">Minimum education (optional)</label>
                            <select id="job-minimum-education" name="minimum_education" value={job.minimum_education} onChange={onChange}>
                                <option value="">No minimum</option>
                                {EDUCATION_LEVELS.map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                        </div>
                        <div className="form-group-custom">
                            <label htmlFor="job-minimum-experience">Minimum experience (years, optional)</label>
                            <input id="job-minimum-experience" type="number" min="0" max="100" name="minimum_experience_years" value={job.minimum_experience_years} onChange={onChange} />
                        </div>
                        <div className="form-group-custom">
                            <label htmlFor="job-minimum-year">Earliest passing year (optional)</label>
                            <input id="job-minimum-year" type="number" min="1900" max="2100" name="minimum_passing_year" value={job.minimum_passing_year} onChange={onChange} />
                        </div>
                        <div className="form-group-custom">
                            <label htmlFor="job-maximum-year">Latest passing year (optional)</label>
                            <input id="job-maximum-year" type="number" min="1900" max="2100" name="maximum_passing_year" value={job.maximum_passing_year} onChange={onChange} />
                        </div>
                        <div className="form-group-custom full-width">
                            <label htmlFor="job-required-skills">Required skills (optional)</label>
                            <input id="job-required-skills" name="required_skills" value={job.required_skills} onChange={onChange} placeholder="Comma-separated, e.g. Python, SQL, React" />
                        </div>
                        <div className="form-group-custom full-width">
                            <label htmlFor="job-eligibility-notes">Additional eligibility notes (optional)</label>
                            <textarea id="job-eligibility-notes" name="eligibility_notes" rows="2" value={job.eligibility_notes} onChange={onChange} />
                        </div>
                        <div className="form-group-custom full-width">
                            <label htmlFor="job-description">Description (optional)</label>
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

export default JobFormModal;
