const express = require("express");
const router = express.Router();
const {
  getAllTheaters,
  getTheaterById,
  createTheater,
  updateTheater,
  deleteTheater,
} = require("../controllers/theater.controller");
const { protect } = require("../middlewares/auth.middleware");

router.get("/", getAllTheaters);
router.get("/:id", getTheaterById);
router.post("/", protect, createTheater);
router.put("/:id", protect, updateTheater);
router.delete("/:id", protect, deleteTheater);

module.exports = router;
