// ─── Admin Routes Index ────────────────────────────────────────────────────────
// Base path: /api/admin
//
// ALL routes in this router are protected with protect + isAdmin.
// Individual resource routers are mounted here.

const express = require("express");
const router  = express.Router();

const { protect, isAdmin } = require("../../middlewares/auth.middleware");

// Import resource routers
const movieRoutes    = require("./movie.routes");
const theaterRoutes  = require("./theater.routes");
const screenRoutes   = require("./screen.routes");
const showtimeRoutes = require("./showtime.routes");

// ─── Apply protect + isAdmin to ALL /api/admin/* routes ───────────────────────
router.use(protect, isAdmin);

// ─── Mount Resource Routers ───────────────────────────────────────────────────
router.use("/movies",    movieRoutes);
router.use("/theaters",  theaterRoutes);
router.use("/screens",   screenRoutes);
router.use("/showtimes", showtimeRoutes);

// ─── Admin Stats (quick overview) ─────────────────────────────────────────────
router.get("/stats", async (req, res, next) => {
  try {
    const { prisma } = require("../../config/db");

    const [users, movies, theaters, screens, showtimes, bookings] = await Promise.all([
      prisma.user.count(),
      prisma.movie.count({ where: { isActive: true } }),
      prisma.theater.count({ where: { isActive: true } }),
      prisma.screen.count(),
      prisma.showtime.count({ where: { isActive: true, startTime: { gte: new Date() } } }),
      prisma.booking.count({ where: { status: "CONFIRMED" } }),
    ]);

    res.status(200).json({
      success: true,
      message: "Admin stats",
      data: { users, movies, theaters, screens, upcomingShowtimes: showtimes, confirmedBookings: bookings },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
