// ─── Theater Validators ───────────────────────────────────────────────────────

const { body } = require("express-validator");
const { validate } = require("../middlewares/validate.middleware");

// ── Create Theater ────────────────────────────────────────────────────────────

const createTheaterValidator = [
  body("name")
    .trim()
    .notEmpty().withMessage("Theater name is required")
    .isLength({ max: 100 }).withMessage("Name must not exceed 100 characters"),

  body("city")
    .trim()
    .notEmpty().withMessage("City is required")
    .isLength({ max: 100 }).withMessage("City must not exceed 100 characters"),

  body("address")
    .trim()
    .notEmpty().withMessage("Address is required")
    .isLength({ max: 300 }).withMessage("Address must not exceed 300 characters"),

  body("phone")
    .optional({ checkFalsy: true, nullable: true })
    .trim()
    .isMobilePhone("any").withMessage("Please provide a valid phone number"),

  validate,
];

// ── Update Theater (all optional) ─────────────────────────────────────────────

const updateTheaterValidator = [
  body("name")
    .optional()
    .trim()
    .notEmpty().withMessage("Name cannot be empty")
    .isLength({ max: 100 }).withMessage("Name must not exceed 100 characters"),

  body("city")
    .optional()
    .trim()
    .notEmpty().withMessage("City cannot be empty"),

  body("address")
    .optional()
    .trim()
    .notEmpty().withMessage("Address cannot be empty"),

  body("phone")
    .optional({ checkFalsy: true, nullable: true })
    .trim()
    .isMobilePhone("any").withMessage("Please provide a valid phone number"),

  body("isActive")
    .optional()
    .isBoolean().withMessage("isActive must be a boolean"),

  validate,
];

module.exports = { createTheaterValidator, updateTheaterValidator };
