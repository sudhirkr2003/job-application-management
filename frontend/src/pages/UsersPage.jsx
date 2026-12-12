function UsersPage({ users }) {
    return (
        <section className="applications-section">
            <div className="section-heading">
                <div>
                    <h4>Registered users</h4>
                    <p>Accounts are created through public job-seeker registration.</p>
                </div>
            </div>
            <div className="table-responsive">
                <table className="table application-table">
                    <thead>
                        <tr><th>USERNAME</th><th>NAME</th><th>EMAIL</th><th>ROLE</th><th>JOINED</th></tr>
                    </thead>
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
            {users.length === 0 && (
                <div className="empty-state">
                    <i className="bi bi-people"></i>
                    <p>No registered users yet.</p>
                </div>
            )}
        </section>
    );
}

export default UsersPage;
