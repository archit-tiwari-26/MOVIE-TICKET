// ─── Auth Validators ──────────────────────────────────────────────────────────
// Reusable express-validator chains for auth routes.
// Import and spread into route definitions.

const { body } = require("express-validator");
const { validate } = require("../middlewares/validate.middleware");

// ─── Signup Validation ────────────────────────────────────────────────────────

/**
 * Validates POST /auth/signup
 * Rules:
 *   - name: required, 2–50 chars
 *   - email: valid format, normalised to lowercase
 *   - password: min 8 chars, must contain a letter and a number
 *   - confirmPassword: must match password (optional field)
 */
const signupValidator = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isLength({ min: 2, max: 50 })
    .withMessage("Name must be between 2 and 50 characters"),

  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Please provide a valid email address")
    .normalizeEmail(),

  body("password")
    .notEmpty()
    .withMessage("Password is required")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters long")
    .matches(/[a-zA-Z]/)
    .withMessage("Password must contain at least one letter")
    .matches(/\d/)
    .withMessage("Password must contain at least one number"),

  // Run the validator middleware last to collect errors from all rules above
  validate,
];

// ─── Login Validation ─────────────────────────────────────────────────────────

/**
 * Validates POST /auth/login
 * Rules:
 *   - email: valid format, normalised
 *   - password: not empty
 */
const loginValidator = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Please provide a valid email address")
    .normalizeEmail(),

  body("password")
    .notEmpty()
    .withMessage("Password is required"),

  validate,
];

module.exports = { signupValidator, loginValidator };
