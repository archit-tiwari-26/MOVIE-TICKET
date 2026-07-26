/**
 * server.js — Application entry point.
 *
 * Responsibilities:
 *   1. Load environment variables (must be first)
 *   2. Connect to PostgreSQL (via Prisma) and Redis
 *   3. Start the HTTP server
 *   4. Register graceful shutdown handlers for SIGTERM / SIGINT
 *   5. Register process-level handlers for unhandled Promise rejections
 *      and uncaught exceptions — prevents silent crashes in production
 *
 * Graceful shutdown order:
 *   SIGTERM / SIGINT
 *     → stop accepting new connections
 *     → wait for in-flight requests to complete (closeAllConnections / close callback)
 *     → disconnect Prisma
 *     → disconnect Redis
 *     → exit(0)
 *
 * If shutdown takes longer than SHUTDOWN_TIMEOUT_MS, force-exit(1).
 */

require("dotenv").config();

const app              = require("./app");
const { connectDB, disconnectDB } = require("./config/db");
const { connectRedis, disconnectRedis } = require("./config/redis");
const logger           = require("./utils/logger");

const PORT                 = process.env.PORT || 5001;
const SHUTDOWN_TIMEOUT_MS  = 10_000; // 10 seconds

// ─── Start server ──────────────────────────────────────────────────────────────
const startServer = async () => {
  try {
    await connectDB();
    await connectRedis();

    const server = app.listen(PORT, () => {
      logger.success(`Server running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV || "development"}`);
      logger.info(`Health check: http://localhost:${PORT}/health`);
    });

    // ── Graceful shutdown ────────────────────────────────────────────────────
    const shutdown = async (signal) => {
      logger.warn(`${signal} received — starting graceful shutdown…`);

      // Force exit if shutdown takes too long
      const forceExit = setTimeout(() => {
        logger.error("Graceful shutdown timed out — forcing exit");
        process.exit(1);
      }, SHUTDOWN_TIMEOUT_MS);
      forceExit.unref(); // don't keep the event loop alive for this timer

      server.close(async () => {
        logger.info("HTTP server closed — no longer accepting connections");
        try {
          await disconnectDB();
          await disconnectRedis();
          logger.success("All connections closed — exiting cleanly");
          clearTimeout(forceExit);
          process.exit(0);
        } catch (err) {
          logger.error("Error during shutdown cleanup:", err.message);
          process.exit(1);
        }
      });
    };

    process.on("SIGTERM", () => shutdown("SIGTERM")); // Render/Railway sends this
    process.on("SIGINT",  () => shutdown("SIGINT"));  // Ctrl+C in local dev

  } catch (error) {
    logger.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

// ─── Process-level safety nets ────────────────────────────────────────────────

/**
 * Unhandled Promise rejections — e.g. a service forgot to catch an async error.
 * In Node 15+ these crash the process by default; we log before crashing so
 * the error is visible in production logs.
 */
process.on("unhandledRejection", (reason, promise) => {
  logger.error(
    "Unhandled Promise Rejection:",
    reason instanceof Error ? reason.stack : String(reason)
  );
  // Let the default behaviour crash the process (exit code 1)
  // so process managers (PM2, Railway) restart it
  process.exit(1);
});

/**
 * Uncaught exceptions — synchronous throw that escaped all try/catch.
 * Log and exit immediately; the process is in an unknown state.
 */
process.on("uncaughtException", (err) => {
  logger.error("Uncaught Exception:", err.stack || err.message);
  process.exit(1);
});

startServer();
