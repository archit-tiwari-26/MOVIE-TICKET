// ─── Movie Validators ─────────────────────────────────────────────────────────

const { body } = require("express-validator");
const { validate } = require("../middlewares/validate.middleware");

const VALID_GENRES = [
  "ACTION", "COMEDY", "DRAMA", "HORROR", "ROMANCE",
  "THRILLER", "SCIFI", "ANIMATION", "DOCUMENTARY", "OTHER",
];

// ── Create Movie ─────────────────────────────────────────────────────────────

const createMovieValidator = [
  body("title")
    .trim()
    .notEmpty().withMessage("Title is required")
    .isLength({ max: 200 }).withMessage("Title must not exceed 200 characters"),

  body("description")
    .trim()
    .notEmpty().withMessage("Description is required")
    .isLength({ max: 2000 }).withMessage("Description must not exceed 2000 characters"),

  body("duration")
    .notEmpty().withMessage("Duration is required")
    .isInt({ min: 1, max: 600 }).withMessage("Duration must be between 1 and 600 minutes"),

  body("genre")
    .notEmpty().withMessage("Genre is required")
    .isIn(VALID_GENRES).withMessage(`Genre must be one of: ${VALID_GENRES.join(", ")}`),

  body("posterUrl")
    .optional({ checkFalsy: true, nullable: true })
    .isURL().withMessage("Poster URL must be a valid URL"),

  body("language")
    .optional({ checkFalsy: true, nullable: true })
    .trim()
    .isLength({ max: 50 }).withMessage("Language must not exceed 50 characters"),

  body("rating")
    .optional({ checkFalsy: true, nullable: true })
    .isFloat({ min: 0, max: 10 }).withMessage("Rating must be between 0 and 10"),

  body("releaseDate")
    .optional({ checkFalsy: true, nullable: true })
    .isISO8601().withMessage("Release date must be a valid ISO 8601 date"),

  validate,
];

// ── Update Movie (all fields optional) ───────────────────────────────────────

const updateMovieValidator = [
  body("title")
    .optional()
    .trim()
    .notEmpty().withMessage("Title cannot be empty")
    .isLength({ max: 200 }).withMessage("Title must not exceed 200 characters"),

  body("description")
    .optional()
    .trim()
    .notEmpty().withMessage("Description cannot be empty"),

  body("duration")
    .optional()
    .isInt({ min: 1, max: 600 }).withMessage("Duration must be between 1 and 600 minutes"),

  body("genre")
    .optional()
    .isIn(VALID_GENRES).withMessage(`Genre must be one of: ${VALID_GENRES.join(", ")}`),

  body("posterUrl")
    .optional({ checkFalsy: true, nullable: true })
    .isURL().withMessage("Poster URL must be a valid URL"),

  body("rating")
    .optional({ checkFalsy: true, nullable: true })
    .isFloat({ min: 0, max: 10 }).withMessage("Rating must be between 0 and 10"),

  body("releaseDate")
    .optional({ checkFalsy: true, nullable: true })
    .isISO8601().withMessage("Release date must be a valid ISO 8601 date"),

  body("isActive")
    .optional()
    .isBoolean().withMessage("isActive must be a boolean"),

  validate,
];

module.exports = { createMovieValidator, updateMovieValidator };
