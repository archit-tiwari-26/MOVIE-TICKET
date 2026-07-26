// ─── Public API Router ────────────────────────────────────────────────────────
// Base path: /api/v1
// All public-facing routes are aggregated here.

const express = require("express");
const router  = express.Router();

const authRoutes     = require("./auth.routes");
const movieRoutes    = require("./movie.routes");
const showtimeRoutes = require("./showtime.routes");   // ← new
const theaterRoutes  = require("./theater.routes");
const bookingRoutes  = require("./booking.routes");
const seatRoutes     = require("./seat.routes");
const userRoutes     = require("./user.routes");

// ─── Mount Routes ─────────────────────────────────────────────────────────────
router.use("/auth",      authRoutes);
router.use("/movies",    movieRoutes);
router.use("/showtimes", showtimeRoutes);  // ← GET /showtimes, GET /showtimes/:id, GET /showtimes/:id/seats
router.use("/theaters",  theaterRoutes);
router.use("/bookings",  bookingRoutes);
router.use("/seats",     seatRoutes);
router.use("/users",     userRoutes);

module.exports = router;
