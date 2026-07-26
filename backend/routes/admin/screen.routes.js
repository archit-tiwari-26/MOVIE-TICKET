// ─── Admin Screen Routes ───────────────────────────────────────────────────────
// Base: /api/admin/screens
// Filter by theater: GET /api/admin/screens?theaterId=...

const express = require("express");
const router  = express.Router();

const {
  getAllScreens,
  getScreenById,
  createScreen,
  updateScreen,
  deleteScreen,
} = require("../../controllers/screen.controller");

const {
  createScreenValidator,
  updateScreenValidator,
} = require("../../validators/screen.validator");

router.route("/")
  .get(getAllScreens)
  .post(createScreenValidator, createScreen);

router.route("/:id")
  .get(getScreenById)
  .put(updateScreenValidator, updateScreen)
  .delete(deleteScreen);

module.exports = router;
