// ─── Theater Controller (Admin) ────────────────────────────────────────────────

const theaterService = require("../services/theater.service");
const { sendSuccess, sendPaginated } = require("../utils/apiResponse");

/**
 * @desc    Get all theaters
 * @route   GET /api/admin/theaters
 * @access  Admin / Public
 */
const getAllTheaters = async (req, res, next) => {
  try {
    const { page, limit, city, search } = req.query;
    const result = await theaterService.getAll({ page, limit, city, search });

    return sendPaginated(res, result.theaters, result.page, result.limit, result.total);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single theater with screens
 * @route   GET /api/admin/theaters/:id
 * @access  Admin / Public
 */
const getTheaterById = async (req, res, next) => {
  try {
    const theater = await theaterService.getById(req.params.id);
    return sendSuccess(res, 200, "Theater fetched successfully", theater);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a theater
 * @route   POST /api/admin/theaters
 * @access  Admin only
 */
const createTheater = async (req, res, next) => {
  try {
    const { name, city, address, phone } = req.body;
    const theater = await theaterService.create({ name, city, address, phone: phone || null });

    return sendSuccess(res, 201, "Theater created successfully", theater);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a theater
 * @route   PUT /api/admin/theaters/:id
 * @access  Admin only
 */
const updateTheater = async (req, res, next) => {
  try {
    const { name, city, address, phone, isActive } = req.body;

    const data = {};
    if (name     !== undefined) data.name     = name;
    if (city     !== undefined) data.city     = city;
    if (address  !== undefined) data.address  = address;
    if (phone    !== undefined) data.phone    = phone;
    if (isActive !== undefined) data.isActive = isActive;

    const theater = await theaterService.update(req.params.id, data);
    return sendSuccess(res, 200, "Theater updated successfully", theater);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a theater (soft delete)
 * @route   DELETE /api/admin/theaters/:id
 * @access  Admin only
 */
const deleteTheater = async (req, res, next) => {
  try {
    await theaterService.delete(req.params.id);
    return sendSuccess(res, 200, "Theater deleted successfully");
  } catch (error) {
    next(error);
  }
};

module.exports = { getAllTheaters, getTheaterById, createTheater, updateTheater, deleteTheater };
