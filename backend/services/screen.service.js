// ─── Screen Service ────────────────────────────────────────────────────────────
// Manages screens (halls) within theaters.
// Auto-generates seats when a screen is created.

const createError = require("http-errors");
const { prisma } = require("../config/db");
const { generateSeatsForScreen } = require("../utils/seatGenerator");
const logger = require("../utils/logger");

const screenService = {

  // ── Get All ────────────────────────────────────────────────────────────────
  getAll: async ({ page = 1, limit = 10, theaterId } = {}) => {
    const skip  = (Number(page) - 1) * Number(limit);
    const where = {};
    if (theaterId) where.theaterId = theaterId;

    const [screens, total] = await Promise.all([
      prisma.screen.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { name: "asc" },
        include: {
          theater: { select: { id: true, name: true, city: true } },
          _count: { select: { seats: true, showtimes: true } },
        },
      }),
      prisma.screen.count({ where }),
    ]);

    return { screens, total, page: Number(page), limit: Number(limit) };
  },

  // ── Get By ID ──────────────────────────────────────────────────────────────
  getById: async (id) => {
    const screen = await prisma.screen.findUnique({
      where: { id },
      include: {
        theater: { select: { id: true, name: true, city: true, address: true } },
        seats: { orderBy: [{ row: "asc" }, { seatNumber: "asc" }] },
        _count: { select: { showtimes: true } },
      },
    });

    if (!screen) throw createError(404, "Screen not found");
    return screen;
  },

  // ── Create ─────────────────────────────────────────────────────────────────
  /**
   * Creates a screen AND auto-generates seats for it.
   * @param {{ name, theaterId, totalSeats }} data
   */
  create: async ({ name, theaterId, totalSeats }) => {
    // Verify parent theater exists
    const theater = await prisma.theater.findUnique({ where: { id: theaterId } });
    if (!theater) throw createError(404, "Theater not found");
    if (!theater.isActive) throw createError(400, "Cannot add a screen to an inactive theater");

    // Create screen + seats in a transaction
    const screen = await prisma.$transaction(async (tx) => {
      const newScreen = await tx.screen.create({
        data: { name, theaterId, totalSeats },
      });

      const seats = generateSeatsForScreen(newScreen.id, totalSeats);
      await tx.seat.createMany({ data: seats, skipDuplicates: true });

      return newScreen;
    });

    logger.success(`Screen created: "${screen.name}" (${totalSeats} seats) in theater ${theaterId}`);
    return screenService.getById(screen.id); // return with full includes
  },

  // ── Update ─────────────────────────────────────────────────────────────────
  update: async (id, { name, totalSeats }) => {
    await screenService.getById(id);

    const data = {};
    if (name)       data.name       = name;
    if (totalSeats) data.totalSeats = totalSeats;

    const screen = await prisma.screen.update({ where: { id }, data });
    logger.info(`Screen updated: "${screen.name}"`);
    return screen;
  },

  // ── Delete ─────────────────────────────────────────────────────────────────
  delete: async (id) => {
    const screen = await screenService.getById(id);

    // Check no upcoming showtimes are attached
    const upcomingShowtimes = await prisma.showtime.count({
      where: { screenId: id, startTime: { gte: new Date() }, isActive: true },
    });

    if (upcomingShowtimes > 0) {
      throw createError(
        400,
        `Cannot delete screen — it has ${upcomingShowtimes} upcoming showtime(s). Cancel them first.`
      );
    }

    // Cascade deletes seats + historical showtimes via DB constraint
    await prisma.screen.delete({ where: { id } });
    logger.warn(`Screen deleted: "${screen.name}" (${id})`);
  },
};

module.exports = screenService;
