// ─── Booking Routes ────────────────────────────────────────────────────────────
// Base: /api/v1/bookings
//
// ALL routes require a valid JWT (protect applied globally below).
// User can only access their own bookings — enforced in the service layer.
//
//   POST   /          → create booking (showtimeId + seatIds[])
//   GET    /my        → list user's own bookings (paginated)
//   GET    /:id       → get single booking (own or admin)
//   DELETE /:id       → cancel booking (own or admin)

const express = require("express");
const router  = express.Router();

const {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
} = require("../controllers/booking.controller");

const { protect } = require("../middlewares/auth.middleware");

const {
  createBookingValidator,
  getMyBookingsValidator,
} = require("../validators/booking.validator");

// ─── Apply JWT protection to all booking routes ────────────────────────────────
router.use(protect);

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/bookings
 *
 * Body:
 *   {
 *     "showtimeId": "clxxx...",
 *     "seatIds":    ["clyyy...", "clzzz..."]
 *   }
 *
 * Success  201 → booking created (status: PENDING)
 * Error    400 → bad input / showtime started / expired
 * Error    409 → Seat Already Booked (DB race condition caught)
 */
router.post("/", createBookingValidator, createBooking);

/**
 * GET /api/v1/bookings/my
 *
 * IMPORTANT: this route MUST be declared before /:id to avoid Express
 * matching "my" as an :id param.
 *
 * Query: ?page=1&limit=10&status=CONFIRMED
 */
router.get("/my", getMyBookingsValidator, getMyBookings);

/**
 * GET /api/v1/bookings/:id
 * Users see own bookings; admins see all.
 */
router.get("/:id", getBookingById);

/**
 * DELETE /api/v1/bookings/:id
 * Cancels the booking (sets status → CANCELLED).
 * Blocked if showtime already started.
 */
router.delete("/:id", cancelBooking);

module.exports = router;
