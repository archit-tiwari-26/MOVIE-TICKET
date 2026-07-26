// ─── Seat Controller ──────────────────────────────────────────────────────────
// Seat availability is primarily exposed via GET /showtimes/:id/seats
// Lock + Release used internally by the booking flow

const seatService = require("../services/seat.service");
const { sendSuccess } = require("../utils/apiResponse");

/**
 * @desc    Get all seats with live availability for a showtime
 * @route   GET /api/v1/seats/showtime/:showtimeId
 * @access  Public
 *
 * (Also available as GET /api/v1/showtimes/:id/seats — preferred URL)
 */
const getSeatsByShowtime = async (req, res, next) => {
  try {
    const data = await seatService.getSeatsByShowtime(req.params.showtimeId);
    return sendSuccess(res, 200, "Seat availability fetched", data);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Lock seats temporarily while user completes checkout (Redis, 10 min)
 * @route   POST /api/v1/seats/lock
 * @access  Private (JWT required)
 *
 * Body: { showtimeId, seatIds: [] }
 */
const lockSeats = async (req, res, next) => {
  try {
    const { showtimeId, seatIds } = req.body;

    if (!showtimeId || !Array.isArray(seatIds) || seatIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "showtimeId and a non-empty seatIds array are required",
      });
    }

    const result = await seatService.lockSeats(showtimeId, seatIds, req.user.id);
    return sendSuccess(res, 200, `${result.locked.length} seat(s) locked for ${result.expiresInSeconds}s`, result);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Release Redis seat locks (user cancelled checkout)
 * @route   POST /api/v1/seats/release
 * @access  Private (JWT required)
 *
 * Body: { showtimeId, seatIds: [] }
 */
const releaseSeats = async (req, res, next) => {
  try {
    const { showtimeId, seatIds } = req.body;

    if (!showtimeId || !Array.isArray(seatIds) || seatIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "showtimeId and a non-empty seatIds array are required",
      });
    }

    await seatService.releaseSeats(showtimeId, seatIds, req.user.id);
    return sendSuccess(res, 200, "Seats released successfully");
  } catch (error) {
    next(error);
  }
};

module.exports = { getSeatsByShowtime, lockSeats, releaseSeats };
