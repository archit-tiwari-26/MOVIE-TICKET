// ─── Admin Theater Routes ──────────────────────────────────────────────────────
// Base: /api/admin/theaters

const express = require("express");
const router  = express.Router();

const {
  getAllTheaters,
  getTheaterById,
  createTheater,
  updateTheater,
  deleteTheater,
} = require("../../controllers/theater.controller");

const {
  createTheaterValidator,
  updateTheaterValidator,
} = require("../../validators/theater.validator");

router.route("/")
  .get(getAllTheaters)
  .post(createTheaterValidator, createTheater);

router.route("/:id")
  .get(getTheaterById)
  .put(updateTheaterValidator, updateTheater)
  .delete(deleteTheater);

module.exports = router;
