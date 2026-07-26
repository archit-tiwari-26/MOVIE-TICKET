// ─── Movie Controller (Public + Admin) ────────────────────────────────────────
// Public routes use getAll + getPublicById (city/date filters supported).
// Admin routes (create/update/delete) are mounted separately at /api/admin/movies.

const movieService = require("../services/movie.service");
const { sendSuccess, sendPaginated } = require("../utils/apiResponse");

// ─── Public ───────────────────────────────────────────────────────────────────

/**
 * @desc    List movies — filterable by genre, search, language, city, date
 * @route   GET /api/v1/movies
 * @route   GET /api/v1/movies?genre=ACTION
 * @route   GET /api/v1/movies?city=Mumbai
 * @route   GET /api/v1/movies?date=2025-08-01
 * @access  Public
 */
const getAllMovies = async (req, res, next) => {
  try {
    const { page, limit, genre, search, language, city, date } = req.query;

    const result = await movieService.getAll({
      page, limit, genre, search, language,
      city: city?.trim(),
      date: date?.trim(),
    });

    return sendPaginated(res, result.movies, result.page, result.limit, result.total);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get full movie detail with upcoming showtimes
 *          Optionally filter showtimes by ?city= and/or ?date=
 * @route   GET /api/v1/movies/:id
 * @route   GET /api/v1/movies/:id?city=Delhi&date=2025-08-01
 * @access  Public
 */
const getMovieById = async (req, res, next) => {
  try {
    const { city, date } = req.query;
    const movie = await movieService.getPublicById(req.params.id, {
      city: city?.trim(),
      date: date?.trim(),
    });

    return sendSuccess(res, 200, "Movie fetched successfully", movie);
  } catch (error) {
    next(error);
  }
};

// ─── Admin (used by /api/admin/movies) ────────────────────────────────────────

/**
 * @desc    Create a new movie
 * @route   POST /api/admin/movies
 * @access  Admin only
 */
const createMovie = async (req, res, next) => {
  try {
    const { title, description, duration, genre, posterUrl, language, rating, releaseDate } = req.body;

    const movie = await movieService.create({
      title,
      description,
      duration:    Number(duration),
      genre,
      posterUrl:   posterUrl   || null,
      language:    language    || "English",
      rating:      rating      ? Number(rating)        : null,
      releaseDate: releaseDate ? new Date(releaseDate) : null,
    });

    return sendSuccess(res, 201, "Movie created successfully", movie);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a movie (partial — only supplied fields updated)
 * @route   PUT /api/admin/movies/:id
 * @access  Admin only
 */
const updateMovie = async (req, res, next) => {
  try {
    const { title, description, duration, genre, posterUrl, language, rating, releaseDate, isActive } = req.body;

    const data = {};
    if (title       !== undefined) data.title       = title;
    if (description !== undefined) data.description = description;
    if (duration    !== undefined) data.duration    = Number(duration);
    if (genre       !== undefined) data.genre       = genre;
    if (posterUrl   !== undefined) data.posterUrl   = posterUrl;
    if (language    !== undefined) data.language    = language;
    if (rating      !== undefined) data.rating      = Number(rating);
    if (releaseDate !== undefined) data.releaseDate = new Date(releaseDate);
    if (isActive    !== undefined) data.isActive    = isActive;

    const movie = await movieService.update(req.params.id, data);
    return sendSuccess(res, 200, "Movie updated successfully", movie);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Soft-delete a movie
 * @route   DELETE /api/admin/movies/:id
 * @access  Admin only
 */
const deleteMovie = async (req, res, next) => {
  try {
    await movieService.delete(req.params.id);
    return sendSuccess(res, 200, "Movie deleted successfully");
  } catch (error) {
    next(error);
  }
};

module.exports = { getAllMovies, getMovieById, createMovie, updateMovie, deleteMovie };
