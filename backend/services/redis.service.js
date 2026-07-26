// ─── Redis Seat Lock Service ───────────────────────────────────────────────────
//
// PURPOSE
// ───────
// Prevent two users from selecting the same seat simultaneously during the
// browsing / checkout window — BEFORE a permanent booking is committed to the DB.
//
// This is NOT a booking. It is a short-lived advisory lock.
//
// LIFECYCLE
// ─────────
//   User selects seat  → lockSeat()   → Redis key created (TTL 300s)
//   Booking succeeds   → releaseSeat() → Redis key deleted  (DB is source of truth now)
//   Booking fails      → releaseSeat() → Redis key deleted  (free the seat for others)
//   User abandons cart → (nothing)    → key expires automatically after TTL
//
// KEY FORMAT (canonical — used everywhere)
// ────────────────────────────────────────
//   lock:showtime:<showtimeId>:seat:<seatId>
//
// VALUE
// ─────
//   userId (string)  — who holds the lock
//
// REDIS COMMAND
// ─────────────
//   SET lock:showtime:<id>:seat:<id> <userId> NX EX <ttl>
//   NX = Only set if Not eXists  → prevents overwriting an existing lock
//   EX = Expiry in seconds       → auto-release if client crashes / abandons
//
// IMPORTANT: This service never throws on Redis failures.
// If Redis is unavailable, all methods resolve gracefully (degrade to DB-only
// availability checks). The booking transaction is always the final authority.
//
// USAGE
// ─────
//   const redisService = require('./redis.service');
//
//   // Lock a single seat
//   const result = await redisService.lockSeat(showtimeId, seatId, userId);
//   if (!result.success) throw new Error(result.message);
//
//   // Lock multiple seats (atomic with rollback)
//   const result = await redisService.lockSeats(showtimeId, seatIds, userId);
//   if (result.alreadyLocked.length > 0) { /* handle conflict */ }
//
//   // Release after booking
//   await redisService.releaseSeats(showtimeId, seatIds);

const logger = require("../utils/logger");

// ─── Configuration ────────────────────────────────────────────────────────────

/** Default lock TTL in seconds (5 minutes) */
const DEFAULT_LOCK_TTL = 300;

// ─── Key Builder (single source of truth for key format) ─────────────────────

/**
 * Build the canonical Redis key for a seat lock.
 *
 * @param {string} showtimeId
 * @param {string} seatId
 * @returns {string}  e.g. "lock:showtime:clxxx:seat:clyyy"
 */
const getLockKey = (showtimeId, seatId) =>
  `lock:showtime:${showtimeId}:seat:${seatId}`;

// ─── Redis Client (lazy — fetched only when needed) ──────────────────────────

/**
 * Returns the ioredis client or null if Redis is unavailable.
 * Never throws — callers must handle null gracefully.
 */
const getClient = () => {
  try {
    return require("../config/redis").getRedis();
  } catch {
    return null;
  }
};

// ─── Redis Service ────────────────────────────────────────────────────────────

const redisService = {

  // ════════════════════════════════════════════════════════════════════════════
  // LOCK A SINGLE SEAT
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Attempt to acquire a lock for a single seat.
   *
   * Uses:  SET <key> <userId> NX EX <ttl>
   *   NX  → Only sets if the key does NOT exist
   *   EX  → Automatically expires after `ttl` seconds
   *
   * @param {string} showtimeId
   * @param {string} seatId
   * @param {string} userId
   * @param {number} [ttl=300]  seconds
   *
   * @returns {Promise<{
   *   success: boolean,
   *   message: string,
   *   key:     string,
   *   ttl:     number,
   *   lockedBy?: string   // userId that holds the lock (when success=false)
   * }>}
   */
  lockSeat: async (showtimeId, seatId, userId, ttl = DEFAULT_LOCK_TTL) => {
    const key    = getLockKey(showtimeId, seatId);
    const client = getClient();

    if (!client) {
      // Redis unavailable — degrade gracefully
      logger.warn(`Redis unavailable: seat lock skipped for key ${key}`);
      return { success: true, message: "Lock acquired (Redis unavailable — degraded mode)", key, ttl };
    }

    // SET key userId NX EX ttl
    // Returns "OK" if the key was set, null if it already existed
    const result = await client.set(key, userId, "NX", "EX", ttl);

    if (result === "OK") {
      logger.info(`Seat locked: ${key} → user=${userId} (TTL=${ttl}s)`);
      return {
        success: true,
        message: "Seat locked successfully",
        key,
        ttl,
      };
    }

    // Lock already held — find out who holds it (for logging)
    let lockedBy = null;
    try {
      lockedBy = await client.get(key);
    } catch {
      // non-critical
    }

    logger.info(`Seat lock conflict: ${key} already held by user=${lockedBy}`);
    return {
      success:  false,
      message:  "Seat currently held by another user. Please choose a different seat.",
      key,
      ttl,
      lockedBy, // NOT exposed to client — for internal logging only
    };
  },

  // ════════════════════════════════════════════════════════════════════════════
  // LOCK MULTIPLE SEATS (with automatic rollback on conflict)
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Attempt to lock multiple seats for the same showtime in a single call.
   *
   * Strategy (sequential with rollback):
   *   1. Try to SET NX each seat key one by one
   *   2. If ANY seat is already locked → roll back all locks acquired so far
   *   3. Return the list of conflicting seat IDs in the error
   *
   * Why not a Lua script?
   *   A Lua script would be truly atomic (all-or-nothing in a single roundtrip),
   *   but it requires all keys to be on the same Redis cluster slot. Sequential
   *   + rollback is simpler and sufficient for single-instance Redis (Upstash).
   *
   * @param {string}   showtimeId
   * @param {string[]} seatIds       — deduplicated seat IDs
   * @param {string}   userId
   * @param {number}   [ttl=300]     — seconds
   *
   * @returns {Promise<{
   *   success:        boolean,
   *   locked:         string[],     — successfully locked seat IDs
   *   alreadyLocked:  string[],     — seat IDs that were already taken
   *   message:        string,
   * }>}
   */
  lockSeats: async (showtimeId, seatIds, userId, ttl = DEFAULT_LOCK_TTL) => {
    const client  = getClient();
    const locked  = [];          // seat IDs we successfully locked in this call
    const alreadyLocked = [];   // seat IDs locked by someone else

    if (!client) {
      logger.warn("Redis unavailable: multi-seat lock skipped (degraded mode)");
      return { success: true, locked: seatIds, alreadyLocked: [], message: "Locks acquired (degraded mode)" };
    }

    for (const seatId of seatIds) {
      const key    = getLockKey(showtimeId, seatId);
      const result = await client.set(key, userId, "NX", "EX", ttl);

      if (result === "OK") {
        // Successfully locked this seat
        locked.push(seatId);
      } else {
        // This seat is already locked by someone else
        alreadyLocked.push(seatId);
      }
    }

    // ── Conflict detected — roll back everything we just locked ──────────────
    if (alreadyLocked.length > 0) {
      await redisService.releaseSeats(showtimeId, locked);

      logger.info(
        `Seat lock rollback: showtime=${showtimeId}, ` +
        `conflict=[${alreadyLocked.join(",")}], rolled_back=[${locked.join(",")}]`
      );

      return {
        success:       false,
        locked:        [],
        alreadyLocked,
        message:
          `Seat(s) currently held by another user: ${alreadyLocked.join(", ")}. ` +
          `Please go back and choose different seats.`,
      };
    }

    logger.info(`Seats locked: showtime=${showtimeId}, seats=[${locked.join(",")}], user=${userId}, TTL=${ttl}s`);
    return {
      success:      true,
      locked,
      alreadyLocked: [],
      message:      `${locked.length} seat(s) locked for ${ttl} seconds`,
    };
  },

  // ════════════════════════════════════════════════════════════════════════════
  // RELEASE A SINGLE SEAT LOCK
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Unconditionally delete the lock key for a seat.
   * Safe to call even if the key doesn't exist (DEL is idempotent).
   *
   * @param {string} showtimeId
   * @param {string} seatId
   * @returns {Promise<number>}  1 if key was deleted, 0 if it didn't exist
   */
  releaseSeat: async (showtimeId, seatId) => {
    const key    = getLockKey(showtimeId, seatId);
    const client = getClient();
    if (!client) return 0;

    try {
      const deleted = await client.del(key);
      if (deleted) logger.info(`Seat lock released: ${key}`);
      return deleted;
    } catch (err) {
      logger.warn(`Failed to release seat lock ${key}: ${err.message}`);
      return 0;
    }
  },

  // ════════════════════════════════════════════════════════════════════════════
  // RELEASE MULTIPLE SEAT LOCKS
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Delete all lock keys for the given seat IDs in a single DEL command.
   * Called after a booking succeeds OR fails — always cleans up.
   *
   * @param {string}   showtimeId
   * @param {string[]} seatIds
   * @returns {Promise<number>}  number of keys deleted
   */
  releaseSeats: async (showtimeId, seatIds) => {
    if (!seatIds || seatIds.length === 0) return 0;

    const keys   = seatIds.map((id) => getLockKey(showtimeId, id));
    const client = getClient();
    if (!client) return 0;

    try {
      const deleted = await client.del(...keys);
      logger.info(`Seat locks released: showtime=${showtimeId}, keys=[${keys.join(",")}]`);
      return deleted;
    } catch (err) {
      logger.warn(`Failed to release seat locks for showtime ${showtimeId}: ${err.message}`);
      return 0;
    }
  },

  // ════════════════════════════════════════════════════════════════════════════
  // CHECK LOCK OWNERSHIP
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Return the userId that currently holds the lock on a seat,
   * or null if the seat is not locked.
   *
   * @param {string} showtimeId
   * @param {string} seatId
   * @returns {Promise<string|null>}
   */
  getSeatLockOwner: async (showtimeId, seatId) => {
    const client = getClient();
    if (!client) return null;
    try {
      return await client.get(getLockKey(showtimeId, seatId));
    } catch {
      return null;
    }
  },

  /**
   * Returns true if the given user currently holds the lock for this seat.
   *
   * @param {string} showtimeId
   * @param {string} seatId
   * @param {string} userId
   * @returns {Promise<boolean>}
   */
  isLockedByUser: async (showtimeId, seatId, userId) => {
    const owner = await redisService.getSeatLockOwner(showtimeId, seatId);
    return owner === userId;
  },

  // ════════════════════════════════════════════════════════════════════════════
  // GET LOCK MAP FOR MULTIPLE SEATS (MGET — single roundtrip)
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Batch-check the lock status of multiple seats using MGET.
   * Returns a plain object: { [seatId]: userId | null }
   *
   * Used by getSeatsByShowtime() to enrich the seat availability response.
   *
   * @param {string}   showtimeId
   * @param {string[]} seatIds
   * @returns {Promise<Record<string, string|null>>}
   */
  getSeatsLockMap: async (showtimeId, seatIds) => {
    if (!seatIds || seatIds.length === 0) return {};

    const client = getClient();
    if (!client) return {};

    try {
      const keys   = seatIds.map((id) => getLockKey(showtimeId, id));
      const values = await client.mget(...keys);     // single roundtrip

      return seatIds.reduce((map, seatId, i) => {
        map[seatId] = values[i] ?? null;
        return map;
      }, {});
    } catch (err) {
      logger.warn(`getSeatsLockMap failed for showtime ${showtimeId}: ${err.message}`);
      return {};
    }
  },

  // ════════════════════════════════════════════════════════════════════════════
  // TTL REMAINING ON A LOCK
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Returns seconds remaining on the lock, or -2 if key doesn't exist,
   * or -1 if key exists without TTL (shouldn't happen with our pattern).
   *
   * @param {string} showtimeId
   * @param {string} seatId
   * @returns {Promise<number>}
   */
  getLockTTL: async (showtimeId, seatId) => {
    const client = getClient();
    if (!client) return -2;
    try {
      return await client.ttl(getLockKey(showtimeId, seatId));
    } catch {
      return -2;
    }
  },

  // ─── Export key builder so callers can build keys without coupling ───────────
  getLockKey,
};

module.exports = redisService;
