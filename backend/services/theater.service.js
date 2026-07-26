// ─── Theater Service ───────────────────────────────────────────────────────────

const createError = require("http-errors");
const { prisma } = require("../config/db");
const logger = require("../utils/logger");

const theaterService = {

  // ── Get All ────────────────────────────────────────────────────────────────
  getAll: async ({ page = 1, limit = 10, city, search } = {}) => {
    const skip  = (Number(page) - 1) * Number(limit);
    const where = { isActive: true };

    if (city)   where.city = { contains: city,   mode: "insensitive" };
    if (search) where.name = { contains: search, mode: "insensitive" };

    const [theaters, total] = await Promise.all([
      prisma.theater.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { name: "asc" },
        include: {
          _count: { select: { screens: true } },
          screens: {
            select: { id: true, name: true, totalSeats: true },
            orderBy: { name: "asc" },
          },
        },
      }),
      prisma.theater.count({ where }),
    ]);

    return { theaters, total, page: Number(page), limit: Number(limit) };
  },

  // ── Get By ID ──────────────────────────────────────────────────────────────
  getById: async (id) => {
    const theater = await prisma.theater.findUnique({
      where: { id },
      include: {
        screens: {
          include: { _count: { select: { seats: true } } },
          orderBy: { name: "asc" },
        },
      },
    });

    if (!theater) throw createError(404, "Theater not found");
    return theater;
  },

  // ── Create ─────────────────────────────────────────────────────────────────
  create: async (data) => {
    const theater = await prisma.theater.create({ data });
    logger.success(`Theater created: "${theater.name}", ${theater.city}`);
    return theater;
  },

  // ── Update ─────────────────────────────────────────────────────────────────
  update: async (id, data) => {
    await theaterService.getById(id); // throws 404 if missing
    const theater = await prisma.theater.update({ where: { id }, data });
    logger.info(`Theater updated: "${theater.name}"`);
    return theater;
  },

  // ── Delete (soft) ──────────────────────────────────────────────────────────
  delete: async (id) => {
    await theaterService.getById(id);
    const theater = await prisma.theater.update({
      where: { id },
      data:  { isActive: false },
    });
    logger.warn(`Theater soft-deleted: "${theater.name}"`);
    return theater;
  },
};

module.exports = theaterService;
