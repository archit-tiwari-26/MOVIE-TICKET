require("dotenv").config();

/**
 * Central export of all environment variables
 * Throws early if a required variable is missing
 */

const required = (key) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

const optional = (key, defaultValue = "") => process.env[key] || defaultValue;

module.exports = {
  // Server
  NODE_ENV: optional("NODE_ENV", "development"),
  PORT: optional("PORT", "5000"),
  CLIENT_URL: optional("CLIENT_URL", "http://localhost:5173"),

  // Database
  DATABASE_URL: required("DATABASE_URL"),

  // Redis
  REDIS_URL: required("REDIS_URL"),

  // JWT
  JWT_SECRET: required("JWT_SECRET"),
  JWT_EXPIRES_IN: optional("JWT_EXPIRES_IN", "7d"),

  // Misc
  BCRYPT_ROUNDS: parseInt(optional("BCRYPT_ROUNDS", "12"), 10),
};
