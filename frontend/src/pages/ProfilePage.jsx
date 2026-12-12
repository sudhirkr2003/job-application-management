import { useState } from "react";

import { EDUCATION_LEVELS } from "../constants";
import RequiredMark from "../components/RequiredMark";

function profileToForm(profile) {
    return {
        phone_number: profile.phone_number || "",
        location: profile.location || "",
        education_level: profile.education_level || "",
        field_of_study: profile.field_of_study || "",
        institution: profile.institution || "",
        passing_year: profile.passing_year ?? "",
        skills: (profile.skills || []).join(", "),
        years_experience: profile.years_experience ?? 0,
        professional_summary: profile.professional_summary || "",
        linkedin_url: profile.linkedin_url || "",
        portfolio_url: profile.portfolio_url || ""
    };
}

function ProfilePage({ user, profile, onSave, onResumeUpload }) {
    const [form, setForm] = useState(() => profileToForm(profile));
    const [saving, setSaving] = useState(false);
    const [resumeFile, setResumeFile] = useState(null);
    const [uploadingResume, setUploadingResume] = useState(false);

    const handleChange = event => {
        setForm(previous => ({ ...previous, [event.target.name]: event.target.value }));
    };

    const submit = async event => {
        event.preventDefault();
        setSaving(true);
        try {
            await onSave({
                ...form,
                passing_year: form.passing_year ? Number(form.passing_year) : null,
                years_experience: Number(form.years_experience || 0),
                skills: form.skills.split(",").map(skill => skill.trim()).filter(Boolean)
            });
        } finally {
            setSaving(false);
        }
    };

    const submitResume = async event => {
        event.preventDefault();
        if (!resumeFile) return;
        setUploadingResume(true);
        try {
            if (await onResumeUpload(resumeFile)) setResumeFile(null);
        } finally {
            setUploadingResume(false);
        }
    };

    return (
        <section className="applications-section profile-card">
            <div className="section-heading">
                <div>
                    <h4>My Profile</h4>
                    <p>Complete your profile and upload a resume before applying.</p>
                </div>
            </div>
            <dl className="profile-data">
                <div><dt>Username</dt><dd>{user.username}</dd></div>
                <div><dt>Email</dt><dd>{user.email || "Not provided"}</dd></div>
                <div><dt>First name</dt><dd>{user.first_name || "Not provided"}</dd></div>
                <div><dt>Last name</dt><dd>{user.last_name || "Not provided"}</dd></div>
            </dl>
            {profile.missing_required_fields?.length > 0 && (
                <p className="eligibility-warning">
                    Complete the required profile details to apply:{" "}
                    {profile.missing_required_fields.join(", ")}.
                </p>
            )}
            <form className="resume-upload-form" onSubmit={submitResume}>
                <div>
                    <strong>Resume <RequiredMark /></strong>
                    <span>
                        {profile.has_resume
                            ? `Uploaded: ${profile.resume_filename}`
                            : "Required before applying. PDF, DOC, or DOCX up to 5 MB."}
                    </span>
                </div>
                <label className="resume-file-picker">
                    <span>{resumeFile?.name || "Choose resume file"}</span>
                    <input
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        required={!profile.has_resume}
                        onChange={event => setResumeFile(event.target.files?.[0] || null)}
                    />
                </label>
                <button
                    className="btn-primary-custom"
                    type="submit"
                    disabled={!resumeFile || uploadingResume}
                >
                    {uploadingResume ? "Uploading…" : "Upload resume"}
                </button>
            </form>
            <form className="candidate-profile-form" onSubmit={submit}>
                <p className="required-field-note">
                    Fields marked <RequiredMark /> are required before applying.
                </p>
                <div className="form-grid">
                    <label className="form-group-custom">
                        <span className="form-field-label">Phone number <RequiredMark /></span>
                        <input name="phone_number" value={form.phone_number} onChange={handleChange} required />
                    </label>
                    <label className="form-group-custom">
                        <span className="form-field-label">Location <RequiredMark /></span>
                        <input name="location" value={form.location} onChange={handleChange} required />
                    </label>
                    <label className="form-group-custom">
                        <span className="form-field-label">Highest education <RequiredMark /></span>
                        <select name="education_level" value={form.education_level} onChange={handleChange} required>
                            <option value="">Select education</option>
                            {EDUCATION_LEVELS.map(([value, label]) => (
                                <option key={value} value={value}>{label}</option>
                            ))}
                        </select>
                    </label>
                    <label className="form-group-custom">
                        <span className="form-field-label">Passing year <RequiredMark /></span>
                        <input type="number" min="1900" max="2100" name="passing_year" value={form.passing_year} onChange={handleChange} required />
                    </label>
                    <label className="form-group-custom">
                        <span className="form-field-label">Field of study <RequiredMark /></span>
                        <input name="field_of_study" value={form.field_of_study} onChange={handleChange} required />
                    </label>
                    <label className="form-group-custom">
                        <span className="form-field-label">Institution <RequiredMark /></span>
                        <input name="institution" value={form.institution} onChange={handleChange} required />
                    </label>
                    <label className="form-group-custom">
                        Years of experience (optional)
                        <input type="number" min="0" max="100" name="years_experience" value={form.years_experience} onChange={handleChange} />
                    </label>
                    <label className="form-group-custom full-width">
                        <span className="form-field-label">
                            Skills <RequiredMark /> <span>(comma-separated)</span>
                        </span>
                        <input name="skills" value={form.skills} onChange={handleChange} required placeholder="Python, SQL, React" />
                    </label>
                    <label className="form-group-custom full-width">
                        Professional summary (optional)
                        <textarea name="professional_summary" rows="3" value={form.professional_summary} onChange={handleChange} />
                    </label>
                    <label className="form-group-custom">
                        LinkedIn URL (optional)
                        <input type="url" name="linkedin_url" value={form.linkedin_url} onChange={handleChange} />
                    </label>
                    <label className="form-group-custom">
                        Portfolio URL (optional)
                        <input type="url" name="portfolio_url" value={form.portfolio_url} onChange={handleChange} />
                    </label>
                </div>
                <button className="btn-primary-custom" type="submit" disabled={saving}>
                    {saving ? "Saving…" : "Save profile"}
                </button>
            </form>
        </section>
    );
}

export default ProfilePage;
