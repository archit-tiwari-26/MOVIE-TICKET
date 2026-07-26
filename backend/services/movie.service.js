// ─── Movie Service (Public + Admin) ───────────────────────────────────────────
// Public:  getAll (filters: genre, search, language, city, date)
//          getPublicById (movie detail + grouped showtimes)
// Admin:   create, update, delete, hardDelete (used by admin controller)

const createError = require("http-errors");
const { prisma } = require("../config/db");
const logger = require("../utils/logger");

// ─── Cache helpers ─────────────────────────────────────────────────────────────
const CACHE_TTL  = 60 * 5; // 5 min
const oneKey     = (id) => `movies:${id}`;

const redis = () => {
  try { return require("../config/redis").getRedis(); }
  catch { return null; }
};

// ─── Build showtime sub-filter for city / date queries ────────────────────────
/**
 * Returns a Prisma `showtimes: { some: { ... } }` clause when city or date
 * is provided, so we only surface movies that are actually playing.
 */
function buildShowtimeFilter(city, date) {
  if (!city && !date) return {};

  const showtimeWhere = { isActive: true };

  if (date) {
    const day = new Date(date);
    if (isNaN(day.getTime())) return {};
    const start = new Date(day); start.setHours(0, 0, 0, 0);
    const end   = new Date(day); end.setHours(23, 59, 59, 999);
    showtimeWhere.startTime = { gte: start, lte: end };
  } else {
    // No date → only upcoming showtimes
    showtimeWhere.startTime = { gte: new Date() };
  }

  if (city) {
    showtimeWhere.screen = {
      theater: {
        isActive: true,
        city: { contains: city.trim(), mode: "insensitive" },
      },
    };
  }

  return { showtimes: { some: showtimeWhere } };
}

// ─── Service ──────────────────────────────────────────────────────────────────
const movieService = {

  // ── Public: Get All ─────────────────────────────────────────────────────────
  /**
   * List active movies with optional filters.
   * Supports: genre, search (title), language, city, date, page, limit.
   *
   * city  → movies playing in theaters in that city
   * date  → movies with at least one showtime on that date
   */
  getAll: async ({ page = 1, limit = 10, genre, search, language, city, date } = {}) => {
    const skip = (Number(page) - 1) * Number(limit);

    // Base filter: active movies only
    const where = { isActive: true, ...buildShowtimeFilter(city, date) };

    if (genre)    where.genre    = genre;
    if (language) where.language = { contains: language.trim(), mode: "insensitive" };
    if (search)   where.title    = { contains: search.trim(),   mode: "insensitive" };

    const [movies, total] = await Promise.all([
      prisma.movie.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { releaseDate: "desc" },
        select: {
          id: true, title: true, description: true, duration: true,
          genre: true, posterUrl: true, language: true, rating: true,
          releaseDate: true, isActive: true, createdAt: true,
          // Include a count of upcoming showtimes for each movie
          _count: { select: { showtimes: true } },
        },
      }),
      prisma.movie.count({ where }),
    ]);

    return { movies, total, page: Number(page), limit: Number(limit) };
  },

  // ── Public: Get By ID ───────────────────────────────────────────────────────
  /**
   * Full movie detail for the public detail page.
   * Returns movie + upcoming showtimes optionally filtered by city / date,
   * organised so the frontend can group them by date/location easily.
   *
   * @param {string} id
   * @param {{ city?: string, date?: string }} options
   */
  getPublicById: async (id, { city, date } = {}) => {
    // Try cache (only when no city/date filter applied)
    const r   = redis();
    const key = `${oneKey(id)}:public`;
    if (!city && !date && r) {
      const cached = await r.get(key);
      if (cached) return JSON.parse(cached);
    }

    const movie = await prisma.movie.findUnique({ where: { id } });
    if (!movie || !movie.isActive) throw createError(404, "Movie not found");

    // Build showtime filter
    const showtimeWhere = { isActive: true };
    if (date) {
      const day = new Date(date);
      const start = new Date(day); start.setHours(0, 0, 0, 0);
      const end   = new Date(day); end.setHours(23, 59, 59, 999);
      showtimeWhere.startTime = { gte: start, lte: end };
    } else {
      showtimeWhere.startTime = { gte: new Date() };
    }
    if (city) {
      showtimeWhere.screen = {
        theater: {
          isActive: true,
          city: { contains: city.trim(), mode: "insensitive" },
        },
      };
    }

    // Fetch movie + filtered showtimes with full location context
    const full = await prisma.movie.findUnique({
      where: { id },
      include: {
        showtimes: {
          where: showtimeWhere,
          orderBy: { startTime: "asc" },
          include: {
            screen: {
              select: {
                id: true, name: true, totalSeats: true,
                theater: {
                  select: { id: true, name: true, city: true, address: true },
                },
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
          take: 50,
        },
      },
    });

    // Group showtimes by date (YYYY-MM-DD) for the frontend date-picker UI
    const groupedShowtimes = {};
    for (const st of full.showtimes) {
      const dateKey = st.startTime.toISOString().slice(0, 10);
      if (!groupedShowtimes[dateKey]) groupedShowtimes[dateKey] = [];
      groupedShowtimes[dateKey].push({
        ...st,
        availableSeats: st.screen.totalSeats - st._count.bookings,
      });
    }

    const result = { ...full, showtimes: full.showtimes, groupedShowtimes };

    // Cache when no filters
    if (!city && !date && r) {
      await r.set(key, JSON.stringify(result), "EX", CACHE_TTL);
    }

    return result;
  },

  // ── Get By ID (Admin — includes inactive) ───────────────────────────────────
  getById: async (id) => {
    const r = redis();
    if (r) {
      const cached = await r.get(oneKey(id));
      if (cached) return JSON.parse(cached);
    }

    const movie = await prisma.movie.findUnique({ where: { id } });
    if (!movie) throw createError(404, "Movie not found");

    if (r) await r.set(oneKey(id), JSON.stringify(movie), "EX", CACHE_TTL);
    return movie;
  },

  // ── Admin: Create ────────────────────────────────────────────────────────────
  create: async (data) => {
    const movie = await prisma.movie.create({ data });
    const r = redis();
    if (r) await r.del("movies:listing");
    logger.success(`Movie created: "${movie.title}"`);
    return movie;
  },

  // ── Admin: Update ────────────────────────────────────────────────────────────
  update: async (id, data) => {
    await movieService.getById(id);
    const movie = await prisma.movie.update({ where: { id }, data });
    const r = redis();
    if (r) await Promise.all([r.del(oneKey(id)), r.del(`${oneKey(id)}:public`)]);
    logger.info(`Movie updated: "${movie.title}"`);
    return movie;
  },

  // ── Admin: Soft Delete ───────────────────────────────────────────────────────
  delete: async (id) => {
    await movieService.getById(id);
    const movie = await prisma.movie.update({ where: { id }, data: { isActive: false } });
    const r = redis();
    if (r) await Promise.all([r.del(oneKey(id)), r.del(`${oneKey(id)}:public`)]);
    logger.warn(`Movie soft-deleted: "${movie.title}"`);
    return movie;
  },

  // ── Admin: Hard Delete ───────────────────────────────────────────────────────
  hardDelete: async (id) => {
    await movieService.getById(id);
    await prisma.movie.delete({ where: { id } });
    const r = redis();
    if (r) await Promise.all([r.del(oneKey(id)), r.del(`${oneKey(id)}:public`)]);
    logger.warn(`Movie hard-deleted: ${id}`);
  },
};

module.exports = movieService;
