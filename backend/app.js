/**
 * app.js — Express application factory.
 *
 * Security layers (in order):
 *   1. CORS       — applied first so pre-flight OPTIONS requests are handled
 *   2. Helmet     — HTTP security headers (CSP, HSTS, X-Frame-Options…)
 *   3. Rate limit — global 200 req/15 min; stricter limits on auth + booking
 *   4. Body parse — 10 KB limit to prevent payload attacks
 *   5. Morgan     — HTTP request logging via structured logger
 *
 * Route order:
 *   /health      — unauthenticated health check (no rate limit)
 *   /api/v1/*    — public + protected user-facing APIs
 *   /api/admin/* — admin-only APIs (role-checked inside router)
 *
 * Error pipeline:
 *   notFound     — catches undefined routes → 404
 *   errorHandler — global catch-all → consistent { success, message } shape
 */

const express    = require("express");
const cors       = require("cors");
const helmet     = require("helmet");
const morgan     = require("morgan");
const logger     = require("./utils/logger");

const { errorHandler, notFound }                    = require("./middlewares/error.middleware");
const { globalLimiter, authLimiter, bookingLimiter } = require("./middlewares/rateLimiter.middleware");

const routes      = require("./routes/index");
const adminRoutes = require("./routes/admin/index");

const app = express();

// ─── Trust proxy — required when deployed behind Render / Railway / Nginx ──────
// Ensures req.ip is the real client IP (not the load-balancer IP) for rate limiting
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// ─── CORS ─────────────────────────────────────────────────────────────────────
// Must come BEFORE Helmet so pre-flight OPTIONS responses include CORS headers
const allowedOrigins = [
  process.env.CLIENT_URL,
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (curl, Postman, server-to-server)
      if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV === "development") {
        return callback(null, true);
      }
      return callback(new Error("CORS policy violation"), false);
    },
    credentials:    true,
    methods:        ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// ─── Security Headers (Helmet) ────────────────────────────────────────────────
app.use(
  helmet({
    // Allow cross-origin requests (needed for frontend on different origin/port)
    crossOriginResourcePolicy: { policy: "cross-origin" },

    // Content Security Policy — restrict where resources can be loaded from.
    // Adjust 'defaultSrc' if serving images/fonts from a CDN.
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc:  ["'self'"],
        styleSrc:   ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc:    ["'self'", "https://fonts.gstatic.com"],
        imgSrc:     ["'self'", "data:", "https:"],
        connectSrc: ["'self'"],
      },
    },

    // Strict-Transport-Security — enforce HTTPS for 1 year in production
    hsts: process.env.NODE_ENV === "production"
      ? { maxAge: 31536000, includeSubDomains: true }
      : false,
  })
);

// ─── Rate Limiting ────────────────────────────────────────────────────────────
// Global limiter applied to all routes
app.use(globalLimiter);

// ─── Body Parsing ─────────────────────────────────────────────────────────────
// 10 KB limit prevents large payload attacks
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));

// ─── HTTP Request Logging (Morgan) ────────────────────────────────────────────
// Pipe Morgan output through our structured logger so it's consistent
if (process.env.NODE_ENV !== "test") {
  const morganFormat = process.env.NODE_ENV === "production" ? "combined" : "dev";
  app.use(morgan(morganFormat, { stream: logger.stream }));
}

// ─── Health Check ─────────────────────────────────────────────────────────────
// Excluded from rate limiting — used by Render/Railway to detect healthy state
app.get("/health", (_req, res) => {
  res.status(200).json({
    status:  "OK",
    uptime:  Math.floor(process.uptime()),
    env:     process.env.NODE_ENV,
    ts:      new Date().toISOString(),
  });
});

// ─── API Routes ───────────────────────────────────────────────────────────────
// Apply stricter limiters to specific route groups before mounting
app.use("/api/v1/auth",     authLimiter);    // 10 req / 15 min  (login, signup)
app.use("/api/v1/bookings", bookingLimiter); // 20 req / 15 min  (seat booking)

app.use("/api/v1",    routes);
app.use("/api/admin", adminRoutes);

// ─── Error Handling ───────────────────────────────────────────────────────────
// Order matters: notFound must come before errorHandler
app.use(notFound);
app.use(errorHandler);

module.exports = app;
