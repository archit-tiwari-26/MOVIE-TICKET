/**
 * errorParser.js
 *
 * Converts raw Axios error objects into user-friendly messages.
 * Centralised here so every page/hook gets the same error UX.
 *
 * Priority order:
 *   1. Server's own `message` field (most specific)
 *   2. HTTP status → known human label
 *   3. Network / timeout fall-back
 */

/** Map HTTP status codes to friendly labels */
const STATUS_MESSAGES = {
  400: "Invalid request. Please check your input.",
  401: "Your session has expired. Please log in again.",
  403: "You don't have permission to do this.",
  404: "The requested resource was not found.",
  409: null, // 409 messages are always specific — use server body
  422: "The data you submitted is invalid.",
  429: "Too many requests. Please slow down and try again.",
  500: "Something went wrong on our end. Please try again shortly.",
  502: "Server is temporarily unavailable. Please try again.",
  503: "Service unavailable. Please try again later.",
};

/**
 * Parse an Axios error into a plain string.
 *
 * @param {Error}  err            — raw error from axios
 * @param {string} [fallback]     — shown when nothing else matches
 * @returns {string}
 */
export function parseError(err, fallback = "An unexpected error occurred.") {
  // No response — network / timeout / CORS
  if (!err.response) {
    if (err.code === "ECONNABORTED" || err.message?.includes("timeout")) {
      return "Request timed out. Please check your connection and try again.";
    }
    return "Network error. Please check your internet connection.";
  }

  const { status, data } = err.response;

  // Server sent a specific message — prefer field-level detail if available
  const serverMsg =
    (Array.isArray(data?.errors) ? (data.errors[0]?.message || data.errors[0]?.msg) : null) ||
    data?.message ||
    data?.error;

  if (serverMsg) return serverMsg;

  // Fall back to our status → label map
  return STATUS_MESSAGES[status] ?? fallback;
}

/**
 * Returns true if the error is a "seat locked / already booked" 409.
 * Used to show a specialised seat map error message.
 */
export function isSeatConflict(err) {
  return (
    err?.response?.status === 409 &&
    /seat|booked|held|conflict/i.test(
      err.response?.data?.message || ""
    )
  );
}

/** True when the session expired or token is missing */
export function isUnauthorized(err) {
  return err?.response?.status === 401;
}

/** True when the user lacks a required role */
export function isForbidden(err) {
  return err?.response?.status === 403;
}
