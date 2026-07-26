/**
 * error.middleware.js
 *
 * notFound     — 404 handler for undefined routes
 * errorHandler — global error handler (must be last middleware in app.js)
 *
 * Handles:
 *   - Prisma errors (P2002, P2025, P2003, P2014, P2000)
 *   - JWT errors (JsonWebTokenError, TokenExpiredError)
 *   - express-validator 422 errors with field-level detail
 *   - SyntaxError (malformed JSON request body)
 *   - http-errors created with createError()
 *   - Generic uncaught errors → 500
 *
 * Response shape (consistent across all errors):
 *   { success: false, message: string, errors?: array, stack?: string }
 */

const logger    = require("../utils/logger");
const { sendError } = require("../utils/apiResponse");

// ─── notFound ──────────────────────────────────────────────────────────────────
const notFound = (req, res, next) => {
  const error    = new Error(`Route not found — ${req.method} ${req.originalUrl}`);
  error.status   = 404;
  next(error);
};

// ─── errorHandler ──────────────────────────────────────────────────────────────
const errorHandler = (err, req, res, _next) => {
  let statusCode = err.status || err.statusCode || 500;
  let message    = err.message || "Internal Server Error";
  const extra    = {};

  // ── Prisma Errors ────────────────────────────────────────────────────────────
  if (err.code?.startsWith("P")) {
    switch (err.code) {
      case "P2002": {
        // Unique constraint — e.g. duplicate email, duplicate seat booking
        statusCode = 409;
        const field = err.meta?.target?.join(", ") || "field";
        message = `A record with this ${field} already exists`;
        break;
      }
      case "P2025":
        // Record not found
        statusCode = 404;
        message = err.meta?.cause || "Record not found";
        break;
      case "P2003":
        // Foreign key violation
        statusCode = 400;
        message = "Related record not found — check the IDs you provided";
        break;
      case "P2014":
        // Required relation violation
        statusCode = 400;
        message = "The change would violate a required relation";
        break;
      case "P2000":
        // Value too long for column
        statusCode = 400;
        message = "Input value is too long for the field";
        break;
      default:
        // Other Prisma errors → let them fall through as 500
        break;
    }
  }

  // ── JWT Errors ────────────────────────────────────────────────────────────────
  if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message    = "Invalid token — please log in again";
  }
  if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message    = "Session expired — please log in again";
  }

  // ── Malformed JSON body ────────────────────────────────────────────────────────
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    statusCode = 400;
    message    = "Invalid JSON — check your request body";
  }

  // ── express-validator 422 errors ──────────────────────────────────────────────
  if (statusCode === 422 && err.errors) {
    extra.errors = err.errors;
  }

  // ── Logging ──────────────────────────────────────────────────────────────────
  if (statusCode >= 500) {
    // 5xx — always log with full stack
    logger.error(
      `[${statusCode}] ${req.method} ${req.originalUrl} — ${message}`,
      "\n",
      err.stack || err
    );
  } else if (statusCode >= 400 && process.env.NODE_ENV === "development") {
    // 4xx — only log in development (don't pollute prod logs with 401s)
    logger.warn(`[${statusCode}] ${req.method} ${req.originalUrl} — ${message}`);
  }

  // ── Include stack in dev only ─────────────────────────────────────────────────
  if (process.env.NODE_ENV === "development") {
    extra.stack = err.stack;
  }

  return sendError(res, statusCode, message, extra);
};

module.exports = { notFound, errorHandler };
