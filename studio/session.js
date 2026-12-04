const API_BASE_URL = "http://localhost:8000";

function redirectToLogin() {
    sessionStorage.removeItem("access_token");
    window.location.replace("../login.html");
}

async function hasValidSession() {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
        return false;
    }

    const response = await fetch(`${API_BASE_URL}/auth/me`, {
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });

    return response.ok;
}

try {
    const allowed = await hasValidSession();

    if (!allowed) {
        redirectToLogin();
    } else {
        document.body.hidden = false;
        await import("./Main.js");
    }
} catch (error) {
    redirectToLogin();
}
