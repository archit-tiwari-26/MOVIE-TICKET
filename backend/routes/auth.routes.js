// ─── Auth Routes ──────────────────────────────────────────────────────────────
// Base path: /api/v1/auth
//
//   POST   /signup  → register a new user
//   POST   /login   → login + receive JWT
//   GET    /profile → get authenticated user's profile (protected)
//   POST   /logout  → invalidate token via Redis blocklist (protected)

const express = require("express");
const router = express.Router();

const { register, login, getProfile, logout } = require("../controllers/auth.controller");
const { protect } = require("../middlewares/auth.middleware");
const { signupValidator, loginValidator } = require("../validators/auth.validator");
const { authLimiter } = require("../middlewares/rateLimiter.middleware");

// ─── Public Routes ────────────────────────────────────────────────────────────

/**
 * POST /api/v1/auth/signup
 * Rate limited + validated → register new user → return JWT
 */
router.post("/signup", authLimiter, signupValidator, register);

/**
 * POST /api/v1/auth/login
 * Rate limited + validated → authenticate → return JWT
 */
router.post("/login", authLimiter, loginValidator, login);

// ─── Protected Routes (JWT required) ──────────────────────────────────────────

/**
 * GET /api/v1/auth/profile
 * Returns the authenticated user's full profile + last 5 bookings
 */
router.get("/profile", protect, getProfile);

/**
 * POST /api/v1/auth/logout
 * Adds the current token to Redis blocklist until it expires
 */
router.post("/logout", protect, logout);

// ─── Legacy aliases (keep backward compat with any existing calls) ─────────────
router.post("/register", authLimiter, signupValidator, register);
router.get("/me", protect, getProfile);

module.exports = router;
