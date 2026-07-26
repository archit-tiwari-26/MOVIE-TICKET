// ─── Screen Validators ────────────────────────────────────────────────────────

const { body } = require("express-validator");
const { validate } = require("../middlewares/validate.middleware");

// ── Create Screen ─────────────────────────────────────────────────────────────

const createScreenValidator = [
  body("name")
    .trim()
    .notEmpty().withMessage("Screen name is required")
    .isLength({ max: 100 }).withMessage("Name must not exceed 100 characters"),

  body("theaterId")
    .trim()
    .notEmpty().withMessage("Theater ID is required"),

  body("totalSeats")
    .notEmpty().withMessage("Total seats is required")
    .isInt({ min: 1, max: 500 }).withMessage("Total seats must be between 1 and 500"),

  validate,
];

// ── Update Screen ─────────────────────────────────────────────────────────────

const updateScreenValidator = [
  body("name")
    .optional()
    .trim()
    .notEmpty().withMessage("Screen name cannot be empty")
    .isLength({ max: 100 }).withMessage("Name must not exceed 100 characters"),

  body("totalSeats")
    .optional()
    .isInt({ min: 1, max: 500 }).withMessage("Total seats must be between 1 and 500"),

  validate,
];

module.exports = { createScreenValidator, updateScreenValidator };
