// ─── Showtime Controller (Public + Admin) ─────────────────────────────────────

const showtimeService = require("../services/showtime.service");
const seatService     = require("../services/seat.service");
const { sendSuccess, sendPaginated } = require("../utils/apiResponse");

// ─── Public ───────────────────────────────────────────────────────────────────

/**
 * @desc    List showtimes — filterable by movieId, screenId, theaterId, date
 * @route   GET /api/v1/showtimes
 * @access  Public
 */
const getAllShowtimes = async (req, res, next) => {
  try {
    const { page, limit, movieId, screenId, theaterId, date } = req.query;
    const result = await showtimeService.getAll({ page, limit, movieId, screenId, theaterId, date });

    return sendPaginated(res, result.showtimes, result.page, result.limit, result.total);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a single showtime with full movie + screen + theater info
 * @route   GET /api/v1/showtimes/:id
 * @access  Public
 */
const getShowtimeById = async (req, res, next) => {
  try {
    const showtime = await showtimeService.getById(req.params.id);
    return sendSuccess(res, 200, "Showtime fetched successfully", showtime);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get real-time seat availability for a showtime
 *          Each seat is marked: AVAILABLE / BOOKED / PENDING / LOCKED
 *          Booked (CONFIRMED or PENDING) seats are unavailable.
 *          Redis-locked seats (mid-checkout) also show as unavailable.
 *
 * @route   GET /api/v1/showtimes/:id/seats
 * @access  Public
 */
const getShowtimeSeats = async (req, res, next) => {
  try {
    const data = await seatService.getSeatsByShowtime(req.params.id);
    return sendSuccess(res, 200, "Seat availability fetched", data);
  } catch (error) {
    next(error);
  }
};

// ─── Admin (mounted at /api/admin/showtimes) ──────────────────────────────────

/**
 * @desc    Create a showtime (validates conflicts, computes endTime)
 * @route   POST /api/admin/showtimes
 * @access  Admin only
 */
const createShowtime = async (req, res, next) => {
  try {
    const { movieId, screenId, startTime } = req.body;
    const showtime = await showtimeService.create({ movieId, screenId, startTime });
    return sendSuccess(res, 201, "Showtime created successfully", showtime);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a showtime's time or active status
 * @route   PUT /api/admin/showtimes/:id
 * @access  Admin only
 */
const updateShowtime = async (req, res, next) => {
  try {
    const { startTime, isActive } = req.body;
    const showtime = await showtimeService.update(req.params.id, { startTime, isActive });
    return sendSuccess(res, 200, "Showtime updated successfully", showtime);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Cancel / soft-delete a showtime
 * @route   DELETE /api/admin/showtimes/:id
 * @access  Admin only
 */
const deleteShowtime = async (req, res, next) => {
  try {
    await showtimeService.delete(req.params.id);
    return sendSuccess(res, 200, "Showtime cancelled successfully");
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllShowtimes,
  getShowtimeById,
  getShowtimeSeats,
  createShowtime,
  updateShowtime,
  deleteShowtime,
};
