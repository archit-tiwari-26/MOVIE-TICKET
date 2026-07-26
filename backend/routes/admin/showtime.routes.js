// ─── Admin Showtime Routes ─────────────────────────────────────────────────────
// Base: /api/admin/showtimes
// Filters: ?movieId= &screenId= &theaterId= &date=YYYY-MM-DD

const express = require("express");
const router  = express.Router();

const {
  getAllShowtimes,
  getShowtimeById,
  getShowtimeSeats,
  createShowtime,
  updateShowtime,
  deleteShowtime,
} = require("../../controllers/showtime.controller");

const {
  createShowtimeValidator,
  updateShowtimeValidator,
} = require("../../validators/showtime.validator");

router.route("/")
  .get(getAllShowtimes)
  .post(createShowtimeValidator, createShowtime);

router.route("/:id")
  .get(getShowtimeById)
  .put(updateShowtimeValidator, updateShowtime)
  .delete(deleteShowtime);

// Admin can also view seat map
router.get("/:id/seats", getShowtimeSeats);

module.exports = router;
