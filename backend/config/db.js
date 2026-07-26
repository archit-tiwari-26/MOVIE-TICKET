const { PrismaClient } = require("@prisma/client");
const logger = require("../utils/logger");

// ─── Prisma Singleton ──────────────────────────────────────────────────────────
// Prevents multiple Prisma Client instances in development (hot-reload)
const globalForPrisma = global;

const prisma = globalForPrisma.prisma || new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["query", "warn", "error"] : ["error"],
});

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Verify database connection on startup
 */
const connectDB = async () => {
  try {
    await prisma.$connect();
    logger.success("PostgreSQL connected via Prisma");
  } catch (error) {
    logger.error("Database connection failed:", error.message);
    throw error;
  }
};

const disconnectDB = async () => {
  await prisma.$disconnect();
  logger.info("PostgreSQL disconnected");
};

module.exports = { prisma, connectDB, disconnectDB };
