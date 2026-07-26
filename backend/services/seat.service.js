// ─── Seat Service ─────────────────────────────────────────────────────────────
//
// Responsibilities:
//   - DB: seat availability per showtime (Prisma query)
//   - Redis: delegates seat locking to redisService (separation of concerns)
//
// Redis logic is NOT inline here — all locking/releasing goes through
// services/redis.service.js so there is a single source of truth for key
// format, TTL, and error handling.

const createError = require("http-errors");
const { prisma }       = require("../config/db");
const redisService     = require("./redis.service");
const logger           = require("../utils/logger");

// Booking statuses that mean a seat is permanently or temporarily taken
const OCCUPIED_STATUSES = ["CONFIRMED", "PENDING"];

const seatService = {

  // ════════════════════════════════════════════════════════════════════════════
  // PUBLIC: GET SEAT AVAILABILITY FOR A SHOWTIME
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Returns every seat for the showtime's screen, enriched with live
   * availability status from both the DB and Redis.
   *
   * A seat is UNAVAILABLE when any of the following is true:
   *   - DB: CONFIRMED booking exists     → status = "BOOKED"   (permanent)
   *   - DB: PENDING  booking exists      → status = "PENDING"  (payment in progress)
   *   - Redis: lock key exists           → status = "LOCKED"   (user mid-checkout)
   *
   * Uses MGET for Redis — all lock checks in a single network roundtrip.
   *
   * @param {string} showtimeId
   * @returns {{ showtime, seats, seatsByRow, summary }}
   */
  getSeatsByShowtime: async (showtimeId) => {

    // ── 1. Load showtime → screen → all seats ──────────────────────────────
    const showtime = await prisma.showtime.findUnique({
      where: { id: showtimeId },
      include: {
        movie: {
          select: { id: true, title: true, duration: true, genre: true, posterUrl: true },
        },
        screen: {
          include: {
            theater: { select: { id: true, name: true, city: true, address: true } },
            seats:   { orderBy: [{ row: "asc" }, { seatNumber: "asc" }] },
          },
        },
      },
    });

    if (!showtime)         throw createError(404, "Showtime not found");
    if (!showtime.isActive) throw createError(400, "This showtime is no longer active");

    // ── 2. DB: load confirmed + pending bookings for this showtime ──────────
    const dbBookings = await prisma.booking.findMany({
      where:  { showtimeId, status: { in: OCCUPIED_STATUSES } },
      select: { seatId: true, status: true },
    });

    const confirmedIds = new Set(dbBookings.filter((b) => b.status === "CONFIRMED").map((b) => b.seatId));
    const pendingIds   = new Set(dbBookings.filter((b) => b.status === "PENDING").map((b) => b.seatId));

    // ── 3. Redis: batch-check all seat locks in ONE MGET roundtrip ──────────
    //    Delegates entirely to redisService — no inline Redis code here.
    const allSeatIds  = showtime.screen.seats.map((s) => s.id);
    const redisLockMap = await redisService.getSeatsLockMap(showtimeId, allSeatIds);
    //  redisLockMap = { [seatId]: userId | null }

    // ── 4. Build enriched seat list ──────────────────────────────────────────
    const seats = showtime.screen.seats.map((seat) => {
      const isConfirmed = confirmedIds.has(seat.id);
      const isPending   = pendingIds.has(seat.id);
      const isLocked    = redisLockMap[seat.id] !== null && redisLockMap[seat.id] !== undefined;
      const isAvailable = !isConfirmed && !isPending && !isLocked;

      return {
        id:          seat.id,
        seatNumber:  seat.seatNumber,
        row:         seat.row,
        seatType:    seat.seatType,
        price:       seat.price,
        isAvailable,
        // Granular status for UI colour-coding
        status: isConfirmed ? "BOOKED"
              : isPending   ? "PENDING"
              : isLocked    ? "LOCKED"
              :               "AVAILABLE",
      };
    });

    // ── 5. Group seats by row (for the seat-map grid UI) ────────────────────
    const seatsByRow = seats.reduce((acc, seat) => {
      if (!acc[seat.row]) acc[seat.row] = [];
      acc[seat.row].push(seat);
      return acc;
    }, {});

    // ── 6. Availability summary ──────────────────────────────────────────────
    const summary = {
      total:     seats.length,
      available: seats.filter((s) => s.isAvailable).length,
      booked:    seats.filter((s) => s.status === "BOOKED").length,
      pending:   seats.filter((s) => s.status === "PENDING").length,
      locked:    seats.filter((s) => s.status === "LOCKED").length,
      byType: {
        REGULAR: {
          total:     seats.filter((s) => s.seatType === "REGULAR").length,
          available: seats.filter((s) => s.seatType === "REGULAR" && s.isAvailable).length,
          price:     seats.find((s)   => s.seatType === "REGULAR")?.price ?? 0,
        },
        PREMIUM: {
          total:     seats.filter((s) => s.seatType === "PREMIUM").length,
          available: seats.filter((s) => s.seatType === "PREMIUM" && s.isAvailable).length,
          price:     seats.find((s)   => s.seatType === "PREMIUM")?.price ?? 0,
        },
        VIP: {
          total:     seats.filter((s) => s.seatType === "VIP").length,
          available: seats.filter((s) => s.seatType === "VIP" && s.isAvailable).length,
          price:     seats.find((s)   => s.seatType === "VIP")?.price ?? 0,
        },
      },
    };

    return {
      showtime: {
        id:        showtime.id,
        startTime: showtime.startTime,
        endTime:   showtime.endTime,
        isActive:  showtime.isActive,
        movie:     showtime.movie,
        screen: {
          id:         showtime.screen.id,
          name:       showtime.screen.name,
          totalSeats: showtime.screen.totalSeats,
          theater:    showtime.screen.theater,
        },
      },
      seats,
      seatsByRow,
      summary,
    };
  },

  // ════════════════════════════════════════════════════════════════════════════
  // LOCK SEATS (called from seat controller — user selecting seats)
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Validates that the requested seats are valid for the showtime, then
   * delegates the actual locking to redisService.lockSeats().
   *
   * Validation performed here (never trust the frontend):
   *   - Showtime exists and is active
   *   - Seat IDs are valid for this showtime's screen
   *   - No seat is already DB-booked (CONFIRMED or PENDING)
   *
   * @param {string}   showtimeId
   * @param {string[]} seatIds
   * @param {string}   userId
   * @param {number}   [ttl=300]
   */
  lockSeats: async (showtimeId, seatIds, userId, ttl = 300) => {

    // ── Validate showtime ────────────────────────────────────────────────────
    const showtime = await prisma.showtime.findUnique({
      where:   { id: showtimeId },
      include: { screen: { include: { seats: { where: { id: { in: seatIds } } } } } },
    });

    if (!showtime)          throw createError(404, "Showtime not found");
    if (!showtime.isActive) throw createError(400, "This showtime has been cancelled");
    if (showtime.startTime <= new Date()) {
      throw createError(400, "Cannot select seats for a showtime that has already started");
    }

    // ── Validate seat IDs belong to this screen ──────────────────────────────
    const foundSeats = showtime.screen.seats;
    if (foundSeats.length !== seatIds.length) {
      const foundIds  = new Set(foundSeats.map((s) => s.id));
      const badIds    = seatIds.filter((id) => !foundIds.has(id));
      throw createError(400, `Seat(s) not valid for this showtime: ${badIds.join(", ")}`);
    }

    // ── Check DB for already-committed bookings ──────────────────────────────
    const alreadyBooked = await prisma.booking.findMany({
      where:  { showtimeId, seatId: { in: seatIds }, status: { in: OCCUPIED_STATUSES } },
      select: { seatId: true, status: true },
    });

    if (alreadyBooked.length > 0) {
      const takenIds = alreadyBooked.map((b) => b.seatId);
      throw createError(409, `Seat(s) already booked: ${takenIds.join(", ")}`);
    }

    // ── Delegate Redis locking to redisService ───────────────────────────────
    const lockResult = await redisService.lockSeats(showtimeId, seatIds, userId, ttl);

    if (!lockResult.success) {
      // Some seat was locked by another user — redisService already rolled back
      throw createError(409, lockResult.message);
    }

    logger.info(`Seats selected: showtime=${showtimeId}, seats=[${seatIds.join(",")}], user=${userId}`);

    return {
      locked:          lockResult.locked,
      expiresInSeconds: ttl,
      message:         lockResult.message,
    };
  },

  // ════════════════════════════════════════════════════════════════════════════
  // RELEASE SEATS (called from seat controller — user cancelled selection)
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Removes Redis locks for seats the user de-selected or abandoned.
   * Delegates directly to redisService — no DB interaction needed.
   *
   * @param {string}   showtimeId
   * @param {string[]} seatIds
   * @param {string}   userId     — only the lock owner should release (advisory)
   */
  releaseSeats: async (showtimeId, seatIds, userId) => {
    // Advisory ownership check — warn but don't block release
    // (if user's session expired and we need to clean up, we still release)
    if (userId) {
      const lockMap = await redisService.getSeatsLockMap(showtimeId, seatIds);
      const foreignLocks = seatIds.filter(
        (id) => lockMap[id] !== null && lockMap[id] !== undefined && lockMap[id] !== userId
      );
      if (foreignLocks.length > 0) {
        logger.warn(
          `Release attempted by non-owner: user=${userId}, ` +
          `seats=[${foreignLocks.join(",")}] — releasing anyway`
        );
      }
    }

    await redisService.releaseSeats(showtimeId, seatIds);
    logger.info(`Seats released: showtime=${showtimeId}, seats=[${seatIds.join(",")}]`);
  },
};

module.exports = seatService;
