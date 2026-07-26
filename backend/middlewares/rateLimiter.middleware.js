/**
 * rateLimiter.middleware.js
 *
 * Production-grade rate limiters using express-rate-limit.
 * Previous implementation was an in-memory Map — this is a proper
 * sliding-window limiter that works correctly behind proxies (Render/Railway).
 *
 * Limiters exported:
 *   globalLimiter  — applied to ALL routes:      200 req / 15 min per IP
 *   authLimiter    — applied to /auth/* routes:   10  req / 15 min per IP
 *   bookingLimiter — applied to /bookings routes: 20  req / 15 min per IP
 */

const rateLimit = require("express-rate-limit");

// ─── Shared response formatter ─────────────────────────────────────────────────
const rateLimitHandler = (req, res) => {
  res.status(429).json({
    success: false,
    message: "Too many requests — please try again later.",
    retryAfter: Math.ceil(req.rateLimit.resetTime / 1000),
  });
};

// ─── Global rate limiter ───────────────────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs:         15 * 60 * 1000, // 15 minutes
  max:              200,             // 200 requests per window per IP
  standardHeaders:  true,            // Return RateLimit-* headers (RFC 6585)
  legacyHeaders:    false,           // Disable X-RateLimit-* legacy headers
  handler:          rateLimitHandler,
  // Skip rate limiting in test environment
  skip: () => process.env.NODE_ENV === "test",
});

// ─── Auth limiter — tighter limit on login/register ───────────────────────────
const authLimiter = rateLimit({
  windowMs:         15 * 60 * 1000, // 15 minutes
  max:              10,              // 10 attempts per window — brute-force protection
  standardHeaders:  true,
  legacyHeaders:    false,
  handler:          rateLimitHandler,
  skip: () => process.env.NODE_ENV === "test",
});

// ─── Booking limiter — prevent seat flooding ──────────────────────────────────
const bookingLimiter = rateLimit({
  windowMs:         15 * 60 * 1000, // 15 minutes
  max:              20,              // 20 booking attempts per window
  standardHeaders:  true,
  legacyHeaders:    false,
  handler:          rateLimitHandler,
  skip: () => process.env.NODE_ENV === "test",
});

module.exports = { globalLimiter, authLimiter, bookingLimiter };
