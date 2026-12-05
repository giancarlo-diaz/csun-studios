// Talks to the backend's /projects routes. Every request sends the login
// token, so the server knows which user is saving.

const API_BASE_URL = "http://localhost:8000";

async function request(path, options) {

    const token = sessionStorage.getItem("access_token");

    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        }
    });

    // The reply may not be JSON (for example if the server is down).
    const body = await response.json().catch(function () {
        return null;
    });

    if (!response.ok) {
        // A validation error (422) sends a list instead of a string.
        const message = typeof body?.detail === "string"
            ? body.detail
            : "Request failed.";

        throw new Error(message);
    }

    return body;
}

// The logged-in user's id, email and role.
export function getCurrentUser() {
    return request("/auth/me");
}

// Your own projects, or every project if you are an admin.
export function listProjects() {
    return request("/projects");
}

// One project, including its saved studio data.
export function getProject(id) {
    return request(`/projects/${id}`);
}

// First save: creates a new project owned by the logged-in user.
export function createProject(payload) {
    return request("/projects", {
        method: "POST",
        body: JSON.stringify(payload)
    });
}

// Later saves: updates the project that is already in the database.
export function updateProject(id, payload) {
    return request(`/projects/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload)
    });
}
