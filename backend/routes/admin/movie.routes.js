// ─── Admin Movie Routes ────────────────────────────────────────────────────────
// Base: /api/admin/movies
// Auth applied globally in routes/admin/index.js

const express = require("express");
const router  = express.Router();

const {
  getAllMovies,
  getMovieById,
  createMovie,
  updateMovie,
  deleteMovie,
} = require("../../controllers/movie.controller");

const {
  createMovieValidator,
  updateMovieValidator,
} = require("../../validators/movie.validator");

// GET    /api/admin/movies          → list with pagination + filters
// POST   /api/admin/movies          → create new movie
router.route("/")
  .get(getAllMovies)
  .post(createMovieValidator, createMovie);

// GET    /api/admin/movies/:id      → get single movie (with showtimes)
// PUT    /api/admin/movies/:id      → update movie
// DELETE /api/admin/movies/:id      → soft-delete movie
router.route("/:id")
  .get(getMovieById)
  .put(updateMovieValidator, updateMovie)
  .delete(deleteMovie);

module.exports = router;
