// ─── Auth Controller ───────────────────────────────────────────────────────────
// Thin layer: parse request → call service → send standardised response

const authService = require("../services/auth.service");
const { sendSuccess } = require("../utils/apiResponse");

/**
 * @desc    Register a new user
 * @route   POST /api/v1/auth/signup
 * @access  Public
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const result = await authService.register({ name, email, password });

    return sendSuccess(res, 201, "Registration successful. Welcome to CineBook!", result);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Login user and return JWT
 * @route   POST /api/v1/auth/login
 * @access  Public
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login({ email, password });

    return sendSuccess(res, 200, "Login successful", result);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get authenticated user's profile
 * @route   GET /api/v1/auth/profile
 * @access  Private (JWT required)
 */
const getProfile = async (req, res, next) => {
  try {
    // req.user is set by the protect middleware
    const user = await authService.getProfile(req.user.id);

    return sendSuccess(res, 200, "Profile fetched successfully", user);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Logout — invalidate JWT via Redis blocklist
 * @route   POST /api/v1/auth/logout
 * @access  Private (JWT required)
 */
const logout = async (req, res, next) => {
  try {
    await authService.logout(req, req.user);

    return sendSuccess(res, 200, "Logged out successfully");
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login, getProfile, logout };
