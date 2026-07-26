// ─── Booking Controller ────────────────────────────────────────────────────────
// Thin layer — parses HTTP request, delegates to bookingService, sends response.

const bookingService = require("../services/booking.service");
const { sendSuccess, sendPaginated } = require("../utils/apiResponse");

/**
 * @desc    Create a booking (one or more seats in a single transaction)
 * @route   POST /api/v1/bookings
 * @access  Private (JWT required)
 *
 * Request body:
 *   {
 *     "showtimeId": "clxxx...",
 *     "seatIds":    ["clyyy...", "clzzz..."]
 *   }
 *
 * Response 201 — booking created (status: PENDING)
 * Response 400 — validation failure (bad input, expired showtime)
 * Response 404 — showtime or seat not found
 * Response 409 — seat already booked (race condition caught)
 */
const createBooking = async (req, res, next) => {
  try {
    const { showtimeId, seatIds } = req.body;

    // req.user is set by the protect middleware — never from the body
    const result = await bookingService.createBooking(req.user.id, {
      showtimeId,
      seatIds,
    });

    return sendSuccess(res, 201, result.message, result);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all bookings for the currently authenticated user
 * @route   GET /api/v1/bookings/my
 * @access  Private (JWT required)
 *
 * Query params:
 *   page   — page number (default 1)
 *   limit  — per page (default 10)
 *   status — filter by status: PENDING | CONFIRMED | CANCELLED
 */
const getMyBookings = async (req, res, next) => {
  try {
    const { page, limit, status } = req.query;

    const result = await bookingService.getMyBookings(req.user.id, {
      page,
      limit,
      status: status?.toUpperCase(),
    });

    return sendPaginated(res, result.bookings, result.page, result.limit, result.total);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a single booking by ID
 * @route   GET /api/v1/bookings/:id
 * @access  Private — user sees own bookings only; admin sees all
 */
const getBookingById = async (req, res, next) => {
  try {
    const booking = await bookingService.getBookingById(
      req.params.id,
      req.user.id,
      req.user.role
    );

    return sendSuccess(res, 200, "Booking fetched successfully", booking);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Cancel a booking (sets status → CANCELLED)
 * @route   DELETE /api/v1/bookings/:id
 * @access  Private — user can cancel own bookings; admin can cancel any
 *
 * Rules enforced by service:
 *   - Cannot cancel after showtime starts
 *   - Cannot cancel an already-cancelled booking
 */
const cancelBooking = async (req, res, next) => {
  try {
    const cancelled = await bookingService.cancelBooking(
      req.params.id,
      req.user.id,
      req.user.role
    );

    return sendSuccess(res, 200, "Booking cancelled successfully", cancelled);
  } catch (error) {
    next(error);
  }
};

module.exports = { createBooking, getMyBookings, getBookingById, cancelBooking };
