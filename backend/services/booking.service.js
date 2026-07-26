// ─── Booking Service ───────────────────────────────────────────────────────────
//
// DESIGN PHILOSOPHY — "Never trust the frontend"
//
// Every check the frontend performed (seat available? showtime active?) is
// re-validated server-side inside a single Prisma transaction. The DB's own
// UNIQUE(showtimeId, seatId) constraint is the ultimate safeguard — if two
// requests race past our application-level checks simultaneously, only one
// INSERT will succeed; the other will receive a P2002 error, which we surface
// as HTTP 409 Conflict.
//
// TRANSACTION FLOW (createBooking):
//
//  ┌─ BEGIN TRANSACTION ──────────────────────────────────────────────────────┐
//  │  Step 1 — Verify showtime exists and is still active                    │
//  │  Step 2 — Verify every requested seat belongs to this showtime's screen │
//  │  Step 3 — Check no seat is already CONFIRMED or PENDING                 │
//  │  Step 4 — Calculate total price from DB prices (never from frontend)    │
//  │  Step 5 — Insert one Booking row per seat                               │
//  │           (DB UNIQUE constraint catches any remaining race conditions)   │
//  │  Step 6 — Release Redis locks (seats are now DB-committed as PENDING)   │
//  └─ COMMIT / ROLLBACK on any error ────────────────────────────────────────┘
//
// STATUS LIFECYCLE:
//   PENDING   → booking created (seat reserved)
//   CONFIRMED → payment successful (not yet implemented — payment gateway hook)
//   CANCELLED → user cancelled or booking expired

const createError = require("http-errors");
const { prisma }       = require("../config/db");
const redisService     = require("./redis.service");  // ← Redis logic separated here
const logger           = require("../utils/logger");

// ── Cache invalidation helper ─────────────────────────────────────────────────
// After a booking mutation the movie's cached seat counts are stale.
// We bust all related Redis keys so the next request re-fetches from the DB.
const invalidateMovieCache = async (movieId) => {
  try {
    const redis = require("../config/redis").getRedis();
    if (redis && movieId) {
      await Promise.all([
        redis.del(`movies:${movieId}`),
        redis.del(`movies:${movieId}:public`),
        redis.del("movies:listing"),
      ]);
    }
  } catch (err) {
    logger.warn(`Failed to invalidate movie cache for ${movieId}:`, err.message);
  }
};

// ─── Constants ────────────────────────────────────────────────────────────────

/** Statuses that mean a seat is already taken */
const OCCUPIED_STATUSES = ["CONFIRMED", "PENDING"];

/** Unique constraint name from schema: @@unique([showtimeId, seatId]) */
const BOOKING_UNIQUE_CONSTRAINT = "bookings_showtimeId_seatId_key";

/** Max seats a single user can book in one transaction */
const MAX_SEATS_PER_BOOKING = 8;


// ─── Service ──────────────────────────────────────────────────────────────────

const bookingService = {

  // ════════════════════════════════════════════════════════════════════════════
  // CREATE BOOKING
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Books one or more seats for a showtime inside a single atomic transaction.
   *
   * @param {string}   userId      — from req.user.id (auth middleware)
   * @param {string}   showtimeId  — target showtime
   * @param {string[]} seatIds     — array of seat IDs to book (1–8)
   *
   * @returns {object} { bookings, totalPrice, showtime, seats }
   *
   * @throws 400 — validation failures (bad input, expired showtime)
   * @throws 404 — showtime or seat not found
   * @throws 409 — seat already booked (application check OR DB constraint)
   */
  createBooking: async (userId, { showtimeId, seatIds }) => {

    // ── Input sanity (never trust the frontend) ───────────────────────────────

    if (!showtimeId || typeof showtimeId !== "string") {
      throw createError(400, "showtimeId is required");
    }

    if (!Array.isArray(seatIds) || seatIds.length === 0) {
      throw createError(400, "seatIds must be a non-empty array");
    }

    if (seatIds.length > MAX_SEATS_PER_BOOKING) {
      throw createError(400, `You can book at most ${MAX_SEATS_PER_BOOKING} seats per transaction`);
    }

    // Deduplicate seat IDs — reject duplicates to prevent buying the same seat twice
    const uniqueSeatIds = [...new Set(seatIds)];
    if (uniqueSeatIds.length !== seatIds.length) {
      throw createError(400, "Duplicate seat IDs detected in the request");
    }

    // ── Main transaction ──────────────────────────────────────────────────────
    let bookings;
    let totalPrice = 0;
    let showtimeRecord;
    let seatsRecord;

    try {
      const result = await prisma.$transaction(async (tx) => {

        // ────────────────────────────────────────────────────────────────────
        // STEP 1 — Verify the showtime exists and is still active
        //
        // We query inside the transaction so the showtime state is consistent
        // with the rest of the writes. If the admin cancels the showtime between
        // the user clicking "Book" and this transaction running, we catch it here.
        // ────────────────────────────────────────────────────────────────────
        const showtime = await tx.showtime.findUnique({
          where: { id: showtimeId },
          include: {
            movie:  { select: { id: true, title: true, duration: true, genre: true } },
            screen: {
              include: {
                theater: { select: { id: true, name: true, city: true } },
                // Load only the requested seats — not all seats on the screen
                seats: { where: { id: { in: uniqueSeatIds } } },
              },
            },
          },
        });

        if (!showtime) {
          throw createError(404, "Showtime not found");
        }

        if (!showtime.isActive) {
          throw createError(400, "This showtime has been cancelled");
        }

        if (showtime.startTime <= new Date()) {
          throw createError(400, "Cannot book tickets for a showtime that has already started");
        }

        // ────────────────────────────────────────────────────────────────────
        // STEP 2 — Verify every requested seat belongs to this showtime's screen
        //
        // The query above already filtered seats by `id: { in: uniqueSeatIds }`.
        // If any ID doesn't belong to this screen, it won't appear in the result.
        // We compare counts to detect invalid/foreign seat IDs.
        // ────────────────────────────────────────────────────────────────────
        const foundSeats = showtime.screen.seats;

        if (foundSeats.length !== uniqueSeatIds.length) {
          // Find which IDs were not found
          const foundIds   = new Set(foundSeats.map((s) => s.id));
          const invalidIds = uniqueSeatIds.filter((id) => !foundIds.has(id));

          throw createError(
            400,
            `Seat(s) not found on this screen: ${invalidIds.join(", ")}`
          );
        }

        // ────────────────────────────────────────────────────────────────────
        // STEP 3 — Check no requested seat is already CONFIRMED or PENDING
        //
        // This is the application-level race-condition guard.
        // We perform this check INSIDE the transaction so it runs with the
        // same snapshot as the subsequent INSERT. However, between this SELECT
        // and the INSERT, another concurrent transaction could still slip in.
        // That last line of defence is the DB UNIQUE constraint (Step 5).
        // ────────────────────────────────────────────────────────────────────
        const existingBookings = await tx.booking.findMany({
          where: {
            showtimeId,
            seatId: { in: uniqueSeatIds },
            status: { in: OCCUPIED_STATUSES },
          },
          select: { seatId: true, status: true },
        });

        if (existingBookings.length > 0) {
          const conflictingIds = existingBookings.map((b) => b.seatId);
          throw createError(
            409,
            `Seat(s) already booked: ${conflictingIds.join(", ")}. ` +
            `Please go back and choose different seats.`
          );
        }

        // ────────────────────────────────────────────────────────────────────
        // STEP 4 — Calculate total price from the DB seat records
        //
        // NEVER accept prices from the frontend. The frontend might be tampered
        // with or the price might have changed. We always read from the DB.
        // ────────────────────────────────────────────────────────────────────
        const computedTotal = foundSeats.reduce((sum, seat) => sum + seat.price, 0);

        // ────────────────────────────────────────────────────────────────────
        // STEP 5 — Insert one Booking row per seat
        //
        // We use createMany for efficiency. Each row has:
        //   userId, showtimeId, seatId, status=PENDING, totalPrice (per-seat)
        //
        // If two transactions reach this point simultaneously for the same
        // (showtimeId, seatId) pair, PostgreSQL will enforce the UNIQUE constraint
        // and throw an error code P2002, which we catch below and convert to 409.
        //
        // Note: Prisma's createMany does NOT return the created records by default.
        // We use createManyAndReturn (Prisma v5.14+) to get IDs for the response.
        // ────────────────────────────────────────────────────────────────────
        const bookingData = foundSeats.map((seat) => ({
          userId,
          showtimeId,
          seatId:     seat.id,
          status:     "CONFIRMED",
          totalPrice: seat.price, // price per seat from DB
        }));

        // createManyAndReturn gives us back the inserted rows (Prisma 5+)
        const createdBookings = await tx.booking.createManyAndReturn({
          data: bookingData,
        });

    // ────────────────────────────────────────────────────────────────────
    // STEP 6 is performed AFTER the transaction commits (see below)
    // ────────────────────────────────────────────────────────────────────

        return {
          bookings:   createdBookings,
          totalPrice: computedTotal,
          showtime,
          seats:      foundSeats,
        };
      }); // ← transaction ends here — PostgreSQL COMMIT

      bookings       = result.bookings;
      totalPrice     = result.totalPrice;
      showtimeRecord = result.showtime;
      seatsRecord    = result.seats;

    } catch (err) {
      // ────────────────────────────────────────────────────────────────────
      // ERROR HANDLING — Prisma P2002 (UNIQUE constraint violation)
      //
      // This is the last line of defence against race conditions.
      // If two requests simultaneously passed the Step 3 check and both
      // attempted to INSERT, PostgreSQL will reject one with a unique
      // violation. Prisma wraps this as error code "P2002".
      //
      // We intercept it and return a clean 409 Conflict response.
      // Any other error is re-thrown as-is for the global error handler.
      // ────────────────────────────────────────────────────────────────────
      if (err.code === "P2002" && err.meta?.target?.includes("showtimeId")) {
        throw createError(
          409,
          "Seat Already Booked — another user just grabbed one of your selected " +
          "seats. Please go back and choose different seats."
        );
      }

      // Re-throw http-errors (400, 404, 409 from our manual throws above)
      // and any unexpected DB errors
      throw err;
    }

    // ──────────────────────────────────────────────────────────────────────────
    // STEP 6 — Release Redis locks via redisService (POST-COMMIT)
    //
    // Seats are now committed as PENDING in PostgreSQL. The Redis seat-selection
    // lock is no longer needed — delegate release to redisService which owns all
    // Redis key format and error handling. If Redis fails, locks expire via TTL.
    // ──────────────────────────────────────────────────────────────────────────
    await redisService.releaseSeats(showtimeId, uniqueSeatIds);

    // Bust Redis movie cache so seat counts are fresh on next page load
    await invalidateMovieCache(showtimeRecord.movie?.id);

    logger.success(
      `Booking created: user=${userId}, showtime=${showtimeId}, ` +
      `seats=[${uniqueSeatIds.join(",")}], total=₹${totalPrice}`
    );

    // ── Build rich response ───────────────────────────────────────────────────
    return {
      bookings,
      totalPrice,
      showtime: {
        id:        showtimeRecord.id,
        startTime: showtimeRecord.startTime,
        endTime:   showtimeRecord.endTime,
        movie:     showtimeRecord.movie,
        screen: {
          name:    showtimeRecord.screen.name,
          theater: showtimeRecord.screen.theater,
        },
      },
      seats: seatsRecord.map((s) => ({
        id:         s.id,
        seatNumber: s.seatNumber,
        row:        s.row,
        seatType:   s.seatType,
        price:      s.price,
      })),
      bookedAt:    bookings[0]?.createdAt,
      status:      "CONFIRMED",
      message:     "Booking confirmed! Your seats are reserved.",
    };
  },

  // ════════════════════════════════════════════════════════════════════════════
  // GET MY BOOKINGS
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Returns paginated booking history for a user.
   * Includes full showtime → movie → theater context for the "My Bookings" page.
   *
   * @param {string} userId
   * @param {{ page, limit, status }} options
   */
  getMyBookings: async (userId, { page = 1, limit = 10, status } = {}) => {
    const skip  = (Number(page) - 1) * Number(limit);
    const where = { userId };

    // Allow filtering by status: ?status=CONFIRMED, ?status=CANCELLED etc.
    if (status) where.status = status;

    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: "desc" },
        include: {
          showtime: {
            include: {
              movie: {
                select: { id: true, title: true, genre: true, posterUrl: true, duration: true },
              },
              screen: {
                include: {
                  theater: { select: { id: true, name: true, city: true } },
                },
              },
            },
          },
          seat: {
            select: { id: true, seatNumber: true, row: true, seatType: true, price: true },
          },
        },
      }),
      prisma.booking.count({ where }),
    ]);

    return { bookings, total, page: Number(page), limit: Number(limit) };
  },

  // ════════════════════════════════════════════════════════════════════════════
  // GET BOOKING BY ID
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Returns a single booking — validates that it belongs to the requesting user
   * (or the user is an admin).
   *
   * @param {string} bookingId
   * @param {string} userId     — from req.user.id
   * @param {string} userRole   — from req.user.role ("USER" | "ADMIN")
   */
  getBookingById: async (bookingId, userId, userRole) => {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        showtime: {
          include: {
            movie: true,
            screen: { include: { theater: true } },
          },
        },
        seat: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!booking) throw createError(404, "Booking not found");

    // Ownership check — users can only view their own bookings
    if (userRole !== "ADMIN" && booking.userId !== userId) {
      throw createError(403, "You do not have permission to view this booking");
    }

    return booking;
  },

  // ════════════════════════════════════════════════════════════════════════════
  // CANCEL BOOKING
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Cancels a booking by setting status → CANCELLED.
   *
   * Business rules:
   *   - Only PENDING or CONFIRMED bookings can be cancelled
   *   - User can only cancel their own bookings (admin can cancel any)
   *   - Cannot cancel after the showtime has started
   *
   * @param {string} bookingId
   * @param {string} userId
   * @param {string} userRole
   */
  cancelBooking: async (bookingId, userId, userRole) => {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        showtime: { select: { startTime: true, isActive: true } },
        seat:     { select: { seatNumber: true } },
      },
    });

    if (!booking) throw createError(404, "Booking not found");

    // Ownership check
    if (userRole !== "ADMIN" && booking.userId !== userId) {
      throw createError(403, "You do not have permission to cancel this booking");
    }

    // Already cancelled?
    if (booking.status === "CANCELLED") {
      throw createError(400, "Booking is already cancelled");
    }

    // Cannot cancel after showtime has started
    if (booking.showtime.startTime <= new Date()) {
      throw createError(
        400,
        "Cannot cancel — the showtime has already started. " +
        "Please contact support for assistance."
      );
    }

    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data:  { status: "CANCELLED" },
      include: { showtime: { select: { movieId: true } } },
    });

    // Bust Redis movie cache so freed seat count is reflected immediately
    await invalidateMovieCache(updated.showtime?.movieId);

    logger.info(`Booking cancelled: ${bookingId} (seat ${booking.seat.seatNumber}) by user ${userId}`);
    return updated;
  },
};

module.exports = bookingService;
