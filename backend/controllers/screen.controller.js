// ─── Screen Controller (Admin) ─────────────────────────────────────────────────

const screenService = require("../services/screen.service");
const { sendSuccess, sendPaginated } = require("../utils/apiResponse");

/**
 * @desc    Get all screens (optionally filtered by theater)
 * @route   GET /api/admin/screens?theaterId=...
 * @access  Admin
 */
const getAllScreens = async (req, res, next) => {
  try {
    const { page, limit, theaterId } = req.query;
    const result = await screenService.getAll({ page, limit, theaterId });

    return sendPaginated(res, result.screens, result.page, result.limit, result.total);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a single screen with all its seats
 * @route   GET /api/admin/screens/:id
 * @access  Admin
 */
const getScreenById = async (req, res, next) => {
  try {
    const screen = await screenService.getById(req.params.id);
    return sendSuccess(res, 200, "Screen fetched successfully", screen);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a screen (auto-generates seats)
 * @route   POST /api/admin/screens
 * @access  Admin only
 */
const createScreen = async (req, res, next) => {
  try {
    const { name, theaterId, totalSeats } = req.body;
    const screen = await screenService.create({ name, theaterId, totalSeats: Number(totalSeats) });

    return sendSuccess(res, 201, `Screen created with ${totalSeats} auto-generated seats`, screen);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a screen's name or totalSeats
 * @route   PUT /api/admin/screens/:id
 * @access  Admin only
 */
const updateScreen = async (req, res, next) => {
  try {
    const { name, totalSeats } = req.body;
    const screen = await screenService.update(req.params.id, {
      name,
      totalSeats: totalSeats ? Number(totalSeats) : undefined,
    });

    return sendSuccess(res, 200, "Screen updated successfully", screen);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a screen (hard delete, blocked if upcoming showtimes exist)
 * @route   DELETE /api/admin/screens/:id
 * @access  Admin only
 */
const deleteScreen = async (req, res, next) => {
  try {
    await screenService.delete(req.params.id);
    return sendSuccess(res, 200, "Screen deleted successfully");
  } catch (error) {
    next(error);
  }
};

module.exports = { getAllScreens, getScreenById, createScreen, updateScreen, deleteScreen };
