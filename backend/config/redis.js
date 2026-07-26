/**
 * config/redis.js — Redis client singleton.
 *
 * Uses ioredis with Upstash-compatible TLS support (rediss:// URLs).
 *
 * Exports:
 *   connectRedis()    — creates and connects the client (called on startup)
 *   disconnectRedis() — gracefully quits (called on SIGTERM/SIGINT)
 *   getRedis()        — returns the live client instance
 */

const Redis  = require("ioredis");
const logger = require("../utils/logger");

let redisClient = null;

const connectRedis = async () => {
  try {
    redisClient = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      enableReadyCheck:     true,
      lazyConnect:          true,

      // Retry strategy: exponential back-off, give up after 5 attempts
      retryStrategy: (times) => {
        if (times > 5) {
          logger.error("Redis: exceeded maximum connection retries — giving up");
          return null; // stop retrying
        }
        const delay = Math.min(times * 200, 2000); // max 2 s
        logger.warn(`Redis: reconnecting in ${delay}ms (attempt ${times})…`);
        return delay;
      },
    });

    redisClient.on("connect",  ()    => logger.success("Redis connected"));
    redisClient.on("error",    (err) => logger.error("Redis error:", err.message));
    redisClient.on("close",    ()    => logger.warn("Redis connection closed"));
    redisClient.on("reconnecting", (ms) => logger.info(`Redis reconnecting in ${ms}ms`));

    await redisClient.connect();
  } catch (error) {
    logger.error("Redis connection failed:", error.message);
    throw error;
  }
};

const disconnectRedis = async () => {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
    logger.info("Redis disconnected");
  }
};

/**
 * Returns the live Redis client.
 * @throws if connectRedis() was not called first.
 */
const getRedis = () => {
  if (!redisClient) {
    throw new Error("Redis client not initialised. Call connectRedis() first.");
  }
  return redisClient;
};

module.exports = { connectRedis, disconnectRedis, getRedis };
