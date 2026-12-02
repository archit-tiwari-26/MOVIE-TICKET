/**
 * api.js — Central Axios instance for all backend calls.
 *
 * Features:
 *   - Base URL from VITE_API_BASE_URL env (falls back to localhost)
 *   - Request interceptor: attaches JWT from localStorage automatically
 *   - Response interceptor:
 *       401 → fires "auth:session-expired" custom event (AuthContext listens)
 *           → clears token + redirects to /login
 *       All errors → normalized by errorParser before re-throwing
 */

import axios from "axios";
import { tokenStorage } from "../utils/tokenStorage";

// ─── Create instance ───────────────────────────────────────────────────────────
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1",
  timeout: 12000,
  headers: { "Content-Type": "application/json" },
});

// ─── Separate instance for Admin API ──────────────────────────────────────────
export const adminApi = axios.create({
  baseURL: import.meta.env.VITE_ADMIN_API_URL || "http://localhost:5000/api/admin",
  timeout: 12000,
  headers: { "Content-Type": "application/json" },
});

// ─── Request interceptor — attach JWT ─────────────────────────────────────────
function attachToken(config) {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
}

api.interceptors.request.use(attachToken, (err) => Promise.reject(err));
adminApi.interceptors.request.use(attachToken, (err) => Promise.reject(err));

// ─── Response interceptor — handle 401 globally ───────────────────────────────

let _sessionExpiredFired = false; // prevent duplicate redirects

const AUTH_CREDENTIAL_URL_RE = /(^|\/)auth\/(login|signup|register)(\?|$)/;

function handleResponseError(error) {
  const requestUrl = error.config?.url || "";
  const isAuthCredentialRequest = AUTH_CREDENTIAL_URL_RE.test(requestUrl);

  if (
    error.response?.status === 401 &&
    !isAuthCredentialRequest &&
    !_sessionExpiredFired
  ) {
    _sessionExpiredFired = true;

    // Clear stored token
    tokenStorage.clear();

    // Notify AuthContext (which lives in the React tree) via a custom event.
    // We can't call React context hooks here directly.
    window.dispatchEvent(new CustomEvent("auth:session-expired", {
      detail: { message: "Your session has expired. Please log in again." },
    }));

    // Redirect to login, preserving the page they were on
    const returnTo = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login?returnTo=${returnTo}`;

    // Reset flag after a tick so future navigations work
    setTimeout(() => { _sessionExpiredFired = false; }, 3000);
  }

  return Promise.reject(error);
}

api.interceptors.response.use((r) => r, handleResponseError);
adminApi.interceptors.response.use((r) => r, handleResponseError);

export default api;
