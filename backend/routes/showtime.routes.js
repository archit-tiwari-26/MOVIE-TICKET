// ─── Public Showtime Routes ────────────────────────────────────────────────────
// Base: /api/v1/showtimes
//
// All routes are PUBLIC — no auth required to browse showtimes or seat maps.
// The seat lock/release endpoints are handled under /api/v1/seats (auth required).

const express = require("express");
const router  = express.Router();

const {
  getAllShowtimes,
  getShowtimeById,
  getShowtimeSeats,
} = require("../controllers/showtime.controller");

/**
 * GET /api/v1/showtimes
 *
 * Query params (all optional):
 *   page      — page number (default 1)
 *   limit     — results per page (default 10)
 *   movieId   — filter by movie
 *   screenId  — filter by screen
 *   theaterId — filter by theater
 *   date      — ISO date string e.g. 2025-08-01
 */
router.get("/", getAllShowtimes);

/**
 * GET /api/v1/showtimes/:id
 * Full showtime detail: movie + screen + theater info + booking count
 */
router.get("/:id", getShowtimeById);

/**
 * GET /api/v1/showtimes/:id/seats
 *
 * Live seat availability map for the showtime.
 * Returns every seat with:
 *   status: AVAILABLE | BOOKED | PENDING | LOCKED
 *   isAvailable: boolean
 *   price, seatType, seatNumber, row
 *
 * Also returns a `seatsByRow` map (grouped) and a `summary` with counts.
 * BOOKED (CONFIRMED) and PENDING seats appear as unavailable.
 * Redis-locked seats (mid-checkout) also appear as unavailable.
 */
router.get("/:id/seats", getShowtimeSeats);

module.exports = router;
