import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api",
    headers: {
        "Content-Type": "application/json"
    }
});

api.interceptors.request.use(config => {
    const token = localStorage.getItem("access_token");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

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
