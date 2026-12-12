import { useEffect, useState } from "react";
import {
    getCurrentUser,
    login,
    logout,
    register
} from "./api";
import Dashboard from "./App";
import "./Auth.css";

const emptyForm = {
    username: "",
    email: "",
    first_name: "",
    last_name: "",
    password: ""
};

function Auth() {
    const [user, setUser] = useState(null);
    const [checkingSession, setCheckingSession] = useState(
        Boolean(localStorage.getItem("access_token"))
    );
    const [isRegister, setIsRegister] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        let isMounted = true;

        if (!localStorage.getItem("access_token")) {
            return () => {
                isMounted = false;
            };
        }

        getCurrentUser()
            .then(response => {
                if (isMounted) setUser(response.data);
            })
            .catch(requestError => {
                if (requestError.response?.status === 401) {
                    logout();
                    if (isMounted) setError("Your session expired. Please sign in again.");
                } else if (isMounted) {
                    setError("Unable to verify your session. Check that the backend is running.");
                }
            })
            .finally(() => {
                if (isMounted) setCheckingSession(false);
            });

        return () => {
            isMounted = false;
        };
    }, []);

    const handleChange = event => {
        setForm({ ...form, [event.target.name]: event.target.value });
    };

    const handleSubmit = async event => {
        event.preventDefault();
        setError("");
        setLoading(true);

        try {
            if (isRegister) await register(form);
            await login(form.username, form.password);
            const response = await getCurrentUser();
            setUser(response.data);
        } catch (requestError) {
            const details = requestError.response?.data;
            setError(
                details
                    ? Object.values(details).flat().join(" ")
                    : "Unable to connect to the server."
            );
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = () => {
        logout();
        setUser(null);
        setForm(emptyForm);
        setError("");
    };

    if (checkingSession) {
        return (
            <div className="auth-page">
                <div className="auth-card text-center">Checking your session…</div>
            </div>
        );
    }

    if (user) return <Dashboard user={user} onLogout={handleLogout} />;

    return (
        <div className="auth-page">
            <div className="auth-card">
                <div className="auth-brand">
                    <div className="auth-brand-icon">
                        <i className="bi bi-briefcase-fill"></i>
                    </div>
                    <h2>CareerTrack</h2>
                    <p>Take control of your career journey.</p>
                </div>

                <div className="auth-heading">
                    <h3>{isRegister ? "Create your account" : "Welcome back!"}</h3>
                    <p>
                        {isRegister
                            ? "Register as a job seeker to find your next role."
                            : "Login to continue to your dashboard."}
                    </p>
                </div>

                {error && <div className="alert alert-danger">{error}</div>}

                <form onSubmit={handleSubmit}>
                    <label htmlFor="username">Username</label>
                    <input
                        id="username"
                        name="username"
                        autoComplete="username"
                        value={form.username}
                        onChange={handleChange}
                        placeholder="Enter your username"
                        required
                    />

                    {isRegister && (
                        <>
                            <label htmlFor="email">Email address</label>
                            <input
                                id="email"
                                type="email"
                                name="email"
                                autoComplete="email"
                                value={form.email}
                                onChange={handleChange}
                                placeholder="Enter your email"
                                required
                            />
                            <div className="auth-name-fields">
                                <div>
                                    <label htmlFor="first_name">First name</label>
                                    <input
                                        id="first_name"
                                        name="first_name"
                                        autoComplete="given-name"
                                        value={form.first_name}
                                        onChange={handleChange}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="last_name">Last name</label>
                                    <input
                                        id="last_name"
                                        name="last_name"
                                        autoComplete="family-name"
                                        value={form.last_name}
                                        onChange={handleChange}
                                    />
                                </div>
                            </div>
                        </>
                    )}

                    <label htmlFor="password">Password</label>
                    <input
                        id="password"
                        type="password"
                        name="password"
                        autoComplete={isRegister ? "new-password" : "current-password"}
                        value={form.password}
                        onChange={handleChange}
                        placeholder="Enter your password"
                        minLength={8}
                        required
                    />

                    <button type="submit" disabled={loading}>
                        {loading
                            ? "Please wait..."
                            : isRegister
                                ? "Create Account"
                                : "Login"}
                    </button>
                </form>

                <div className="auth-switch">
                    {isRegister
                        ? "Already have an account?"
                        : "Don't have an account?"}
                    <button
                        type="button"
                        onClick={() => {
                            setIsRegister(!isRegister);
                            setError("");
                        }}
                    >
                        {isRegister ? "Login" : "Register"}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default Auth;
