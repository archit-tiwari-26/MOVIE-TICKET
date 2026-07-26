// ─── Auth Middleware ───────────────────────────────────────────────────────────
// protect     — verifies JWT, attaches req.user
// restrictTo  — role-based access (reusable RBAC factory)
// isAdmin     — convenience wrapper: restrictTo("ADMIN")

const createError = require("http-errors");
const { verifyToken, extractToken } = require("../utils/jwtHelper");
const { prisma } = require("../config/db");

// ─── protect ─────────────────────────────────────────────────────────────────

/**
 * @middleware protect
 *
 * 1. Reads Bearer token from Authorization header
 * 2. Verifies the JWT signature and expiry
 * 3. Checks if token is on the Redis blocklist (logout)
 * 4. Loads fresh user record from DB (to catch deactivated accounts)
 * 5. Attaches full user object to req.user
 *
 * @throws 401 — no token / invalid / expired / blocklisted
 * @throws 401 — user no longer exists in DB
 */
const protect = async (req, res, next) => {
  try {
    // ── 1. Extract token ────────────────────────────────────────────────────
    const token = extractToken(req);
    if (!token) {
      return next(createError(401, "Access denied — please log in"));
    }

    // ── 2. Verify signature + expiry ────────────────────────────────────────
    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (err) {
      if (err.name === "TokenExpiredError") {
        return next(createError(401, "Session expired — please log in again"));
      }
      return next(createError(401, "Invalid token — please log in again"));
    }

    // ── 3. Check Redis blocklist (logged-out tokens) ────────────────────────
    try {
      const { getRedis } = require("../config/redis");
      const redis = getRedis();
      const isBlocklisted = await redis.get(`blocklist:${token}`);
      if (isBlocklisted) {
        return next(createError(401, "Token has been invalidated — please log in again"));
      }
    } catch {
      // Redis not available — skip blocklist check gracefully
      // This ensures the app still works without Redis in development
    }

    // ── 4. Load fresh user from DB ──────────────────────────────────────────
    // Catches cases where the account was deleted after the token was issued
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!user) {
      return next(createError(401, "Account not found — please log in again"));
    }

    // ── 5. Attach to request ────────────────────────────────────────────────
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

// ─── restrictTo ───────────────────────────────────────────────────────────────

/**
 * @middleware restrictTo
 *
 * Role-based access control factory — MUST be used after protect.
 * Accepts one or more role strings and blocks requests whose user
 * does not match any of them.
 *
 * Usage:
 *   router.delete("/:id", protect, restrictTo("ADMIN"), controller.delete);
 *   router.put("/:id",    protect, restrictTo("ADMIN", "USER"), controller.update);
 *
 * @param {...string} roles — e.g. "ADMIN", "USER"
 */
const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      // Safeguard: protect middleware must run first
      return next(createError(401, "Authentication required"));
    }

    if (!roles.includes(req.user.role)) {
      return next(
        createError(
          403,
          `Access denied — requires role: ${roles.join(" or ")}`
        )
      );
    }

    next();
  };
};

// ─── isAdmin ──────────────────────────────────────────────────────────────────

/**
 * @middleware isAdmin
 *
 * Convenience middleware — reusable shorthand for restrictTo("ADMIN").
 * Must be used after protect.
 *
 * Usage:
 *   router.post("/movies", protect, isAdmin, movieController.create);
 */
const isAdmin = restrictTo("ADMIN");

// ─── optionalAuth ─────────────────────────────────────────────────────────────

/**
 * @middleware optionalAuth
 *
 * Attaches req.user if a valid token is present, but does NOT block
 * the request if no token is provided. Useful for public routes that
 * behave differently for logged-in users.
 *
 * Usage:
 *   router.get("/movies", optionalAuth, movieController.getAll);
 */
const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) return next(); // no token — continue as guest

    const decoded = verifyToken(token);
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, name: true, email: true, role: true },
    });

    if (user) req.user = user;
    next();
  } catch {
    // Invalid token on optional route — just continue as guest
    next();
  }
};

module.exports = { protect, restrictTo, isAdmin, optionalAuth };
