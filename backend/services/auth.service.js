// ─── Auth Service ──────────────────────────────────────────────────────────────
// Business logic: registration, login, profile, logout (token blocklist)

const bcrypt = require("bcryptjs");
const createError = require("http-errors");
const { prisma } = require("../config/db");
const { signToken, extractToken } = require("../utils/jwtHelper");
const logger = require("../utils/logger");

// Safe user fields — never return password
const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

const authService = {
  // ── Register ────────────────────────────────────────────────────────────────
  /**
   * Create a new user account.
   * @param {{ name: string, email: string, password: string }} data
   * @returns {{ user: object, token: string }}
   */
  register: async ({ name, email, password }) => {
    // 1. Check for duplicate email
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw createError(409, "An account with this email already exists");
    }

    // 2. Hash password
    const rounds = parseInt(process.env.BCRYPT_ROUNDS, 10) || 12;
    const hashedPassword = await bcrypt.hash(password, rounds);

    // 3. Create user in DB
    const user = await prisma.user.create({
      data: { name, email, password: hashedPassword },
      select: SAFE_USER_SELECT,
    });

    // 4. Sign JWT
    const token = signToken({ id: user.id, email: user.email, role: user.role });

    logger.success(`New user registered: ${user.email} (${user.role})`);
    return { user, token };
  },

  // ── Login ───────────────────────────────────────────────────────────────────
  /**
   * Authenticate a user and return a JWT.
   * @param {{ email: string, password: string }} credentials
   * @returns {{ user: object, token: string }}
   */
  login: async ({ email, password }) => {
    // 1. Find user (include password for comparison)
    const user = await prisma.user.findUnique({ where: { email } });

    // Use same error for both "not found" and "wrong password" to prevent enumeration
    if (!user) {
      throw createError(401, "Invalid email or password");
    }

    // 2. Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw createError(401, "Invalid email or password");
    }

    // 3. Strip password from response
    const { password: _pwd, ...safeUser } = user;

    // 4. Sign JWT
    const token = signToken({ id: user.id, email: user.email, role: user.role });

    logger.info(`User logged in: ${user.email}`);
    return { user: safeUser, token };
  },

  // ── Get Profile ─────────────────────────────────────────────────────────────
  /**
   * Fetch the authenticated user's profile.
   * @param {string} userId
   * @returns {object} User (without password)
   */
  getProfile: async (userId) => {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...SAFE_USER_SELECT,
        bookings: {
          select: {
            id: true,
            status: true,
            totalPrice: true,
            createdAt: true,
            showtime: {
              select: {
                startTime: true,
                movie: { select: { title: true, genre: true } },
                screen: {
                  select: {
                    name: true,
                    theater: { select: { name: true, city: true } },
                  },
                },
              },
            },
            seat: { select: { seatNumber: true, seatType: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 5, // return last 5 bookings in profile
        },
      },
    });

    if (!user) {
      throw createError(404, "User not found");
    }

    return user;
  },

  // ── Logout ──────────────────────────────────────────────────────────────────
  /**
   * Invalidate a JWT by storing it in the Redis blocklist until it expires.
   * @param {object} req - Express request (used to extract the token)
   * @param {object} decodedUser - Decoded JWT payload (for exp)
   */
  logout: async (req, decodedUser) => {
    try {
      const { getRedis } = require("../config/redis");
      const redis = getRedis();
      const token = extractToken(req);

      if (token && decodedUser?.exp) {
        // TTL = seconds remaining until token naturally expires
        const ttl = decodedUser.exp - Math.floor(Date.now() / 1000);
        if (ttl > 0) {
          await redis.set(`blocklist:${token}`, "1", "EX", ttl);
        }
      }
    } catch {
      // Redis may not be connected in development — fail silently
      logger.warn("Logout: Redis blocklist unavailable, token not invalidated");
    }

    logger.info(`User logged out: ${decodedUser?.email}`);
  },
};

module.exports = authService;
