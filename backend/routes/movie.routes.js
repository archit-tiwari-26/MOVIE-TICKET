// ─── Public Movie Routes ───────────────────────────────────────────────────────
// Base: /api/v1/movies
//
// GET routes are PUBLIC — no auth required.
// POST/PUT/DELETE are handled by /api/admin/movies (protect + isAdmin applied there).

const express = require("express");
const router  = express.Router();

const { getAllMovies, getMovieById } = require("../controllers/movie.controller");

/**
 * GET /api/v1/movies
 *
 * Query params (all optional — can be combined):
 *   page      — page number (default 1)
 *   limit     — results per page (default 10)
 *   genre     — e.g. ACTION, SCIFI, DRAMA ...
 *   search    — partial title match (case-insensitive)
 *   language  — e.g. English, Tamil, Hindi
 *   city      — only movies showing in theaters in this city
 *   date      — only movies with showtimes on this date (YYYY-MM-DD)
 *
 * Examples:
 *   /api/v1/movies?city=Mumbai
 *   /api/v1/movies?date=2025-08-01
 *   /api/v1/movies?genre=ACTION&city=Delhi
 *   /api/v1/movies?search=dark&language=English
 */
router.get("/", getAllMovies);

/**
 * GET /api/v1/movies/:id
 *
 * Full movie detail with upcoming showtimes grouped by date.
 * Optional query params to filter the showtimes returned:
 *   city  — only showtimes in theaters in this city
 *   date  — only showtimes on this date (YYYY-MM-DD)
 *
 * Examples:
 *   /api/v1/movies/abc123
 *   /api/v1/movies/abc123?city=Mumbai
 *   /api/v1/movies/abc123?date=2025-08-01&city=Delhi
 */
router.get("/:id", getMovieById);

module.exports = router;
