const jwt = require("jsonwebtoken");

/**
 * Sign a JWT token
 * @param {object} payload - Data to encode in the token
 * @param {string} expiresIn - Token expiry (default from env)
 * @returns {string} Signed JWT string
 */
const signToken = (payload, expiresIn = process.env.JWT_EXPIRES_IN || "7d") => {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });
};

/**
 * Verify a JWT token
 * @param {string} token
 * @returns {object} Decoded payload
 * @throws {JsonWebTokenError | TokenExpiredError}
 */
const verifyToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

/**
 * Extract token from Authorization header
 * @param {object} req - Express request
 * @returns {string|null} Token string or null
 */
const extractToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.split(" ")[1];
  }
  return null;
};

module.exports = { signToken, verifyToken, extractToken };
