// ─── Showtime Validators ──────────────────────────────────────────────────────

const { body } = require("express-validator");
const { validate } = require("../middlewares/validate.middleware");

// ── Create Showtime ───────────────────────────────────────────────────────────

const createShowtimeValidator = [
  body("movieId")
    .trim()
    .notEmpty().withMessage("Movie ID is required"),

  body("screenId")
    .trim()
    .notEmpty().withMessage("Screen ID is required"),

  body("startTime")
    .notEmpty().withMessage("Start time is required")
    .isISO8601().withMessage("Start time must be a valid ISO 8601 datetime (e.g. 2025-08-01T10:00:00Z)")
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error("Start time must be in the future");
      }
      return true;
    }),

  validate,
];

// ── Update Showtime ───────────────────────────────────────────────────────────

const updateShowtimeValidator = [
  body("startTime")
    .optional()
    .isISO8601().withMessage("Start time must be a valid ISO 8601 datetime")
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error("Start time must be in the future");
      }
      return true;
    }),

  body("isActive")
    .optional()
    .isBoolean().withMessage("isActive must be a boolean"),

  validate,
];

module.exports = { createShowtimeValidator, updateShowtimeValidator };
