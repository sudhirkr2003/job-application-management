import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api",
    headers: {
        "Content-Type": "application/json"
    }
});

let refreshPromise = null;

api.interceptors.request.use(config => {
    const token = localStorage.getItem("access_token");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

function isAuthenticationEndpoint(url = "") {
    return [
        "/auth/token/",
        "/auth/token/refresh/",
        "/auth/google/",
        "/auth/register/"
    ].some(endpoint => url.endsWith(endpoint));
}

function refreshAccessToken() {
    if (!refreshPromise) {
        const refresh = localStorage.getItem("refresh_token");
        if (!refresh) {
            return Promise.reject(new Error("No refresh token is available."));
        }

        const baseUrl = api.defaults.baseURL.replace(/\/+$/, "");
        refreshPromise = axios
            .post(`${baseUrl}/auth/token/refresh/`, { refresh })
            .then(response => {
                const { access, refresh: rotatedRefresh } = response.data;
                if (!access) {
                    throw new Error("The token refresh response did not include an access token.");
                }
                localStorage.setItem("access_token", access);
                if (rotatedRefresh) {
                    localStorage.setItem("refresh_token", rotatedRefresh);
                }
                return access;
            })
            .finally(() => {
                refreshPromise = null;
            });
    }

    return refreshPromise;
}

function expireSession() {
    const hadSession = Boolean(
        localStorage.getItem("access_token") || localStorage.getItem("refresh_token")
    );
    logout();
    if (hadSession) {
        window.dispatchEvent(new Event("careertrack:session-expired"));
    }
}

api.interceptors.response.use(
    response => response,
    async error => {
        const request = error.config;
        const accessToken = localStorage.getItem("access_token");
        if (
            error.response?.status !== 401
            || !request
            || request._retry
            || isAuthenticationEndpoint(request.url)
            || !accessToken
        ) {
            return Promise.reject(error);
        }

        request._retry = true;
        if (!localStorage.getItem("refresh_token")) {
            expireSession();
            return Promise.reject(error);
        }

        try {
            const refreshedAccessToken = await refreshAccessToken();
            request.headers = request.headers || {};
            request.headers.Authorization = `Bearer ${refreshedAccessToken}`;
            return api(request);
        } catch (refreshError) {
            if ([401, 403].includes(refreshError.response?.status)) {
                expireSession();
            }
            return Promise.reject(refreshError);
        }
    }
);

export const login = async (username, password) => {
    const response = await api.post("/auth/token/", { username, password });
    localStorage.setItem("access_token", response.data.access);
    localStorage.setItem("refresh_token", response.data.refresh);
    return response.data;
};

export const register = data => api.post("/auth/register/", data);
export const signInWithGoogle = credential =>
    api.post("/auth/google/", { credential });
export const getCurrentUser = () => api.get("/auth/me/");
export const getCandidateProfile = () => api.get("/auth/profile/");
export const updateCandidateProfile = data => api.patch("/auth/profile/", data);
export const uploadCandidateResume = file => {
    const formData = new FormData();
    formData.append("resume", file);
    return api.post("/auth/profile/resume/", formData, {
        headers: { "Content-Type": "multipart/form-data" }
    });
};
export const getUsers = () => api.get("/auth/users/");
export const logout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
};

export const getJobs = params => api.get("/jobs/", { params });
export const createJob = data => api.post("/jobs/", data);
export const updateJob = (id, data) => api.patch(`/jobs/${id}/`, data);
export const deleteJob = id => api.delete(`/jobs/${id}/`);

export const getApplications = () => api.get("/applications/");
export const createApplication = data => api.post("/applications/", data);
export const updateApplicationStatus = (id, data) =>
    api.patch(`/applications/${id}/`, data);
export const downloadApplicationResume = id =>
    api.get(`/applications/${id}/resume/`, { responseType: "blob" });

export default api;
