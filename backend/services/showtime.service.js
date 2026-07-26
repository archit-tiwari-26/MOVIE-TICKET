// ─── Showtime Service ──────────────────────────────────────────────────────────
// Manages showtimes with conflict detection on the same screen.

const createError = require("http-errors");
const { prisma } = require("../config/db");
const logger = require("../utils/logger");

const redis = () => {
  try { return require("../config/redis").getRedis(); }
  catch { return null; }
};

const invalidateMovieCache = async (movieId) => {
  const r = redis();
  if (r && movieId) {
    try {
      await Promise.all([
        r.del(`movies:${movieId}`),
        r.del(`movies:${movieId}:public`),
        r.del("movies:listing")
      ]);
    } catch (err) {
      logger.warn(`Failed to invalidate cache for movie ${movieId}:`, err.message);
    }
  }
};

const showtimeService = {

  // ── Get All ────────────────────────────────────────────────────────────────
  getAll: async ({ page = 1, limit = 10, movieId, screenId, theaterId, date } = {}) => {
    const skip  = (Number(page) - 1) * Number(limit);
    const where = { isActive: true };

    if (movieId)   where.movieId  = movieId;
    if (screenId)  where.screenId = screenId;
    if (theaterId) where.screen   = { theaterId };

    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      where.startTime = { gte: start, lte: end };
    } else {
      // Default: only show future showtimes
      where.startTime = { gte: new Date() };
    }

    const [showtimes, total] = await Promise.all([
      prisma.showtime.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { startTime: "asc" },
        include: {
          movie: {
            select: { id: true, title: true, duration: true, genre: true, posterUrl: true },
          },
          screen: {
            include: {
              theater: { select: { id: true, name: true, city: true } },
            },
          },
          _count: {
            select: {
              bookings: {
                where: { status: { in: ["CONFIRMED", "PENDING"] } }
              }
            }
          },
        },
      }),
      prisma.showtime.count({ where }),
    ]);

    return { showtimes, total, page: Number(page), limit: Number(limit) };
  },

  // ── Get By ID ──────────────────────────────────────────────────────────────
  getById: async (id) => {
    const showtime = await prisma.showtime.findUnique({
      where: { id },
      include: {
        movie: true,
        screen: {
          include: {
            theater: true,
            seats: { orderBy: [{ row: "asc" }, { seatNumber: "asc" }] },
          },
        },
        bookings: {
          where:  { status: { in: ["CONFIRMED", "PENDING"] } },
          select: { seatId: true, status: true },
        },
      },
    });

    if (!showtime) throw createError(404, "Showtime not found");
    return showtime;
  },

  // ── Create ─────────────────────────────────────────────────────────────────
  create: async ({ movieId, screenId, startTime }) => {
    const start = new Date(startTime);

    if (start <= new Date()) {
      throw createError(400, "Showtime must be scheduled in the future");
    }

    // Verify movie and screen exist in parallel
    const [movie, screen] = await Promise.all([
      prisma.movie.findUnique({ where: { id: movieId } }),
      prisma.screen.findUnique({ where: { id: screenId } }),
    ]);

    if (!movie)  throw createError(404, "Movie not found");
    if (!screen) throw createError(404, "Screen not found");
    if (!movie.isActive) throw createError(400, "Movie is not active");

    // Calculate end time from movie duration (minutes → ms)
    const end = new Date(start.getTime() + movie.duration * 60 * 1000);

    // ── Conflict Detection ────────────────────────────────────────────────────
    // A conflict exists if another active showtime on the same screen overlaps
    // the new showtime's [start, end] window.
    // Overlap condition: existingStart < newEnd AND existingEnd > newStart
    const conflict = await prisma.showtime.findFirst({
      where: {
        screenId,
        isActive: true,
        AND: [
          { startTime: { lt: end   } },
          { endTime:   { gt: start } },
        ],
      },
    });

    if (conflict) {
      throw createError(
        409,
        `Schedule conflict: screen already has a showtime from ` +
        `${conflict.startTime.toLocaleTimeString()} to ${conflict.endTime.toLocaleTimeString()}`
      );
    }

    const showtime = await prisma.showtime.create({
      data:    { movieId, screenId, startTime: start, endTime: end },
      include: {
        movie:  { select: { title: true, duration: true } },
        screen: { include: { theater: { select: { name: true, city: true } } } },
      },
    });

    await invalidateMovieCache(movieId);

    logger.success(`Showtime created: "${movie.title}" at ${start.toISOString()} on screen ${screenId}`);
    return showtime;
  },

  // ── Update ─────────────────────────────────────────────────────────────────
  update: async (id, { startTime, isActive }) => {
    const existing = await showtimeService.getById(id);

    const data = {};

    if (startTime !== undefined) {
      const start = new Date(startTime);
      if (start <= new Date()) throw createError(400, "Showtime must be in the future");

      const end = new Date(start.getTime() + existing.movie.duration * 60 * 1000);

      // Conflict check (excluding self)
      const conflict = await prisma.showtime.findFirst({
        where: {
          screenId: existing.screenId,
          isActive: true,
          id: { not: id },
          AND: [
            { startTime: { lt: end   } },
            { endTime:   { gt: start } },
          ],
        },
      });

      if (conflict) {
        throw createError(
          409,
          `Schedule conflict: screen already occupied from ` +
          `${conflict.startTime.toLocaleTimeString()} to ${conflict.endTime.toLocaleTimeString()}`
        );
      }

      data.startTime = start;
      data.endTime   = end;
    }

    if (isActive !== undefined) data.isActive = isActive;

    const showtime = await prisma.showtime.update({ where: { id }, data });
    await invalidateMovieCache(existing.movieId);
    logger.info(`Showtime updated: ${id}`);
    return showtime;
  },

  // ── Delete ─────────────────────────────────────────────────────────────────
  delete: async (id) => {
    const existing = await showtimeService.getById(id);

    // Check for confirmed bookings
    const confirmedBookings = await prisma.booking.count({
      where: { showtimeId: id, status: "CONFIRMED" },
    });

    if (confirmedBookings > 0) {
      throw createError(
        400,
        `Cannot delete showtime — it has ${confirmedBookings} confirmed booking(s). Cancel them first.`
      );
    }

    // Soft delete
    await prisma.showtime.update({ where: { id }, data: { isActive: false } });
    await invalidateMovieCache(existing.movieId);
    logger.warn(`Showtime soft-deleted: ${id}`);
  },
};

module.exports = showtimeService;
