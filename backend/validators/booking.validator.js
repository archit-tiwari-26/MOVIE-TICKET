// ─── Booking Validators ───────────────────────────────────────────────────────

const { body, query } = require("express-validator");
const { validate } = require("../middlewares/validate.middleware");

// ── Create Booking ────────────────────────────────────────────────────────────

/**
 * Validates POST /api/v1/bookings
 *
 * Note: These are input FORMAT validators only.
 * Business logic (seat availability, showtime active, etc.) is always
 * re-validated server-side inside the Prisma transaction — never trusted
 * from the frontend alone.
 */
const createBookingValidator = [
  body("showtimeId")
    .trim()
    .notEmpty()
    .withMessage("showtimeId is required")
    .isString()
    .withMessage("showtimeId must be a string"),

  body("seatIds")
    .isArray({ min: 1, max: 8 })
    .withMessage("seatIds must be an array with 1 to 8 seats"),

  body("seatIds.*")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Each seat ID must be a non-empty string"),

  validate,
];

// ── Get My Bookings ───────────────────────────────────────────────────────────

const getMyBookingsValidator = [
  query("status")
    .optional()
    .isIn(["PENDING", "CONFIRMED", "CANCELLED"])
    .withMessage("status must be one of: PENDING, CONFIRMED, CANCELLED"),

  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("page must be a positive integer"),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage("limit must be between 1 and 50"),

  validate,
];

module.exports = { createBookingValidator, getMyBookingsValidator };
