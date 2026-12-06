// Where the backend lives.
// npm run dev   -> the Docker backend on this computer (port 8000).
// npm run build -> "/api" on the same site; Caddy forwards it to the backend.
export const API_BASE_URL = import.meta.env.DEV
    ? "http://localhost:8000"
    : "/api";
