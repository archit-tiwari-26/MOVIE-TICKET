// ─── User Controller ───────────────────────────────────────────────────────────

/**
 * @desc    Get all users
 * @route   GET /api/v1/users
 * @access  Private (Admin)
 */
const getAllUsers = async (req, res, next) => {
  try {
    res.status(200).json({ message: "getAllUsers — not yet implemented" });
  } catch (error) { next(error); }
};

/**
 * @desc    Get user profile by ID
 * @route   GET /api/v1/users/:id
 * @access  Private
 */
const getUserById = async (req, res, next) => {
  try {
    res.status(200).json({ message: "getUserById — not yet implemented" });
  } catch (error) { next(error); }
};

/**
 * @desc    Update user profile
 * @route   PUT /api/v1/users/:id
 * @access  Private
 */
const updateUser = async (req, res, next) => {
  try {
    res.status(200).json({ message: "updateUser — not yet implemented" });
  } catch (error) { next(error); }
};

/**
 * @desc    Delete a user
 * @route   DELETE /api/v1/users/:id
 * @access  Private (Admin)
 */
const deleteUser = async (req, res, next) => {
  try {
    res.status(200).json({ message: "deleteUser — not yet implemented" });
  } catch (error) { next(error); }
};

module.exports = { getAllUsers, getUserById, updateUser, deleteUser };
