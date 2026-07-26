/**
 * Standardised API response helpers
 * All responses follow the shape:
 *   { success, message, data?, errors? }
 */

/**
 * Send a success response
 * @param {object} res - Express response object
 * @param {number} statusCode - HTTP status code (default 200)
 * @param {string} message - Human-readable success message
 * @param {any}    data    - Response payload
 */
const sendSuccess = (res, statusCode = 200, message = "Success", data = null) => {
  const response = { success: true, message };
  if (data !== null && data !== undefined) response.data = data;
  return res.status(statusCode).json(response);
};

/**
 * Send an error response
 * @param {object} res       - Express response object
 * @param {number} statusCode - HTTP status code
 * @param {string} message   - Error message
 * @param {object} meta      - Additional metadata (e.g. validation errors, stack)
 */
const sendError = (res, statusCode = 500, message = "Internal Server Error", meta = {}) => {
  const response = { success: false, message, ...meta };
  return res.status(statusCode).json(response);
};

/**
 * Send a paginated response
 * @param {object} res
 * @param {Array}  data
 * @param {number} page
 * @param {number} limit
 * @param {number} total
 */
const sendPaginated = (res, data, page, limit, total) => {
  return res.status(200).json({
    success: true,
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
};

module.exports = { sendSuccess, sendError, sendPaginated };
