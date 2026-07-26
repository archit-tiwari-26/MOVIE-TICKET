// ─── Public Seat Routes ────────────────────────────────────────────────────────
// Base: /api/v1/seats
//
// GET  /showtime/:showtimeId   — public seat availability
// POST /lock                   — lock seats during checkout (🔒 JWT)
// POST /release                — release seat locks (🔒 JWT)

const express = require("express");
const router  = express.Router();

const { getSeatsByShowtime, lockSeats, releaseSeats } = require("../controllers/seat.controller");
const { protect } = require("../middlewares/auth.middleware");

/**
 * GET /api/v1/seats/showtime/:showtimeId
 * Alias for GET /api/v1/showtimes/:id/seats — both work.
 */
router.get("/showtime/:showtimeId", getSeatsByShowtime);

/**
 * POST /api/v1/seats/lock
 * Body: { showtimeId: string, seatIds: string[] }
 * Acquires 10-minute Redis lock on seats to prevent race conditions during checkout.
 */
router.post("/lock", protect, lockSeats);

/**
 * POST /api/v1/seats/release
 * Body: { showtimeId: string, seatIds: string[] }
 * Releases Redis locks (user cancelled checkout or timed out).
 */
router.post("/release", protect, releaseSeats);

module.exports = router;
