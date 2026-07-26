# 🎬 CineBook — Movie Ticket Booking System

A full-stack, production-grade movie ticket booking system built with Node.js, React, PostgreSQL, and Redis.

---

## 📋 Table of Contents

- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Database Design](#database-design)
- [Booking Flow](#booking-flow)
- [Redis Seat Locking](#redis-seat-locking)
- [Race Condition Handling](#race-condition-handling)
- [Security](#security)
- [API Reference](#api-reference)
- [Local Development](#local-development)
- [Deployment](#deployment)
- [Test Credentials](#test-credentials)
- [Future Scope](#future-scope)

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                        CLIENT                           │
│         React (Vite) + Tailwind CSS + Axios             │
│         Deployed on: Vercel                             │
└────────────────────────┬────────────────────────────────┘
                         │ HTTPS (REST API)
┌────────────────────────▼────────────────────────────────┐
│                       BACKEND                           │
│         Node.js + Express.js (MVC Architecture)         │
│         Deployed on: Render / Railway                   │
│                                                         │
│  Middlewares: CORS → Helmet → Rate Limit → Auth → Route │
└────────┬───────────────────────────────┬────────────────┘
         │ Prisma ORM                    │ ioredis
┌────────▼────────┐            ┌─────────▼──────────┐
│   PostgreSQL    │            │       Redis         │
│  (Neon.tech)   │            │   (Upstash)         │
│                 │            │                     │
│  Persistent     │            │  Ephemeral          │
│  Data Store     │            │  • Seat Locks       │
│  • Users        │            │  • Token Blocklist  │
│  • Movies       │            │                     │
│  • Bookings     │            └─────────────────────┘
│  • etc.         │
└─────────────────┘
```

### Design Decisions

| Decision | Rationale |
|----------|-----------|
| **Monolithic** over microservices | Simpler to deploy, debug, and maintain at this scale |
| **REST** over GraphQL | Widely understood, better tooling, fits MVC naturally |
| **Prisma ORM** over raw SQL | Type-safe queries, automatic migrations, readable schema |
| **Redis advisory locks** over DB locks | Sub-millisecond, prevents UX freezes, naturally expire via TTL |
| **JWT** over sessions | Stateless, works across distributed deployments |

---

## Tech Stack

### Backend
| Layer | Technology |
|-------|-----------|
| Runtime | Node.js |
| Framework | Express.js |
| ORM | Prisma v5 |
| Database | PostgreSQL (Neon) |
| Cache / Locks | Redis (Upstash via ioredis) |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| Validation | express-validator |
| Rate Limiting | express-rate-limit |
| Security Headers | helmet |
| Logging | Custom structured logger |

### Frontend
| Layer | Technology |
|-------|-----------|
| Framework | React (Vite) |
| Routing | React Router v7 |
| HTTP Client | Axios |
| Styling | Tailwind CSS v4 |
| State | React Context API |

---

## Database Design

```
┌──────────┐         ┌──────────────┐         ┌──────────┐
│  User    │         │   Booking    │         │ Showtime │
│──────────│    ┌────│──────────────│────┐    │──────────│
│ id (PK)  │    │    │ id (PK)      │    │    │ id (PK)  │
│ name     │    │    │ userId (FK)  │────┼────│ movieId  │
│ email    │◄───┘    │ showtimeId   │◄───┘    │ screenId │
│ password │         │ seatId (FK)  │─────┐   │ startTime│
│ role     │         │ status       │     │   │ endTime  │
└──────────┘         │ totalPrice   │     │   │ isActive │
                     │ createdAt    │     │   └────┬─────┘
                     └──────────────┘     │        │
                                          │   ┌────▼─────┐    ┌──────────┐
          UNIQUE(showtimeId, seatId) ◄────┘   │  Screen  │    │  Movie   │
          ← prevents double booking           │──────────│    │──────────│
                                              │ id (PK)  │    │ id (PK)  │
                     ┌──────────┐             │ theaterId│    │ title    │
                     │  Seat    │             │ name     │    │ genre    │
                     │──────────│             │totalSeats│    │ duration │
                     │ id (PK)  │◄────────────│          │    │posterUrl │
                     │ screenId │        ┌────└──────────┘    └──────────┘
                     │seatNumber│        │
                     │ seatType │   ┌────▼─────┐
                     │  row     │   │ Theater  │
                     │  price   │   │──────────│
                     └──────────┘   │ id (PK)  │
                                    │ name     │
                                    │ city     │
                                    │ address  │
                                    └──────────┘
```

### Seat Types & Pricing

| Type | Price |
|------|-------|
| REGULAR | ₹150 |
| PREMIUM | ₹250 |
| VIP | ₹400 |

### Booking Status Flow

```
PENDING → CONFIRMED → CANCELLED
                ↑
         (payment confirmation)
```

---

## Booking Flow

```
1. User browses movies
   GET /api/v1/movies?city=Mumbai

2. User selects a showtime
   GET /api/v1/movies/:id  (includes grouped showtimes)

3. User views available seats
   GET /api/v1/showtimes/:id/seats
   Response: { seats[], summary: { available, booked, locked } }

4. User clicks a seat → LOCK (advisory, 5 min TTL)
   POST /api/v1/seats/lock
   Body: { showtimeId, seatIds: ["seat-uuid"] }
   → Redis: SET lock:showtime:{id}:seat:{id} {userId} NX EX 300

5. User clicks "Confirm Booking"
   POST /api/v1/bookings
   Body: { showtimeId, seatIds: ["seat-uuid"] }

   Backend:
   a. Verify seats exist
   b. Verify user holds Redis lock for each seat
   c. Begin Prisma transaction:
      - Check seats are not CONFIRMED/PENDING
      - INSERT into bookings (one row per seat)
   d. Commit transaction
   e. Delete Redis locks (they fulfilled their purpose)
   f. Return booking confirmation

6. Success → Show confirmation screen
   { bookingId, seats[], totalPrice, showtime, status: "PENDING" }

7. User leaves page without booking → cleanup
   POST /api/v1/seats/release (fire-and-forget from useEffect cleanup)
```

---

## Redis Seat Locking

### Why Redis for locking?

Database row-level locks would block other reads and cause poor UX (seat map freezes). Redis advisory locks are:
- **Non-blocking** — they don't prevent DB reads, they're just flags
- **Ephemeral** — auto-expire via TTL, no manual cleanup needed
- **Fast** — sub-millisecond SET/GET operations
- **Atomic** — `SET NX` is a single atomic command

### Lock Key Pattern

```
lock:showtime:{showtimeId}:seat:{seatId}
```

### Lock Lifecycle

```
SELECT SEAT          → SET lock:showtime:X:seat:Y userId NX EX 300
                                                 ↑         ↑
                                               atomic   5 min TTL

DESELECT SEAT        → DEL lock:showtime:X:seat:Y

BOOKING SUCCESS      → DEL lock:showtime:X:seat:Y  (server-side, after commit)

BOOKING FAILURE      → DEL lock:showtime:X:seat:Y  (release for others)

USER LEAVES PAGE     → POST /seats/release (fire & forget cleanup)

TTL EXPIRES          → Lock auto-removed by Redis (safety net)
```

### Seat Status Precedence (GET /showtimes/:id/seats)

```
DB CONFIRMED  → BOOKED   (red)    — permanent
DB PENDING    → PENDING  (orange) — may complete or expire
Redis locked  → LOCKED   (yellow) — someone is in checkout
None          → AVAILABLE (green) — can be selected
```

---

## Race Condition Handling

### The Problem

When two users select the same seat simultaneously:

```
User A: Checks seat → AVAILABLE ──────────────────┐
User B: Checks seat → AVAILABLE ──────────────┐   │
                                              │   │
User B: Redis lock → ACQUIRED ◄───────────────┘   │
User A: Redis lock → NX FAILS (key exists) ◄───────┘
         → Error: "This seat is currently held by another user"
```

### The Guarantee — Database Level (Last Line of Defence)

Even if Redis fails or the advisory lock is bypassed:

```sql
-- schema.prisma
@@unique([showtimeId, seatId])
```

The Prisma transaction catches `P2002` (unique constraint violation):

```
User A: BEGIN TRANSACTION
User B: BEGIN TRANSACTION
User A: INSERT booking (showtimeId=1, seatId=5) → SUCCESS, COMMIT
User B: INSERT booking (showtimeId=1, seatId=5) → P2002 UNIQUE VIOLATION
         → ROLLBACK
         → HTTP 409 "Seat already booked"
```

### Two-Layer Defence

| Layer | Mechanism | When it fires |
|-------|-----------|---------------|
| **Layer 1** | Redis `SET NX` | Seat selection (optimistic, fast) |
| **Layer 2** | DB `UNIQUE` constraint | Booking commit (authoritative, final) |

---

## Security

| Measure | Implementation |
|---------|---------------|
| Password hashing | bcryptjs with 12 rounds |
| JWT signing | HS256, 128-char hex secret |
| Token invalidation | Redis blocklist on logout |
| Route protection | `protect` middleware on all `/bookings`, `/admin` |
| Role-based access | `restrictTo("ADMIN")` / `isAdmin` middleware |
| Brute-force protection | Auth routes: 10 req / 15 min per IP |
| Seat flooding | Booking routes: 20 req / 15 min per IP |
| Global rate limit | 200 req / 15 min per IP |
| Security headers | Helmet (CSP, HSTS, X-Frame-Options, etc.) |
| Request size | 10 KB body limit |
| CORS | Allowlist of known origins |

---

## API Reference

### Authentication
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/v1/auth/signup` | — | Register a new user |
| POST | `/api/v1/auth/login` | — | Login, receive JWT |
| GET | `/api/v1/auth/profile` | ✅ | Get own profile |
| POST | `/api/v1/auth/logout` | ✅ | Blocklist JWT |

### Movies (Public)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/movies` | List movies (`?city=`, `?genre=`, `?search=`, `?date=`) |
| GET | `/api/v1/movies/:id` | Movie detail + grouped showtimes |

### Showtimes & Seats (Public)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/showtimes/:id` | Showtime detail |
| GET | `/api/v1/showtimes/:id/seats` | Live seat availability (DB + Redis) |

### Bookings (Auth required)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/bookings` | Create booking (Prisma transaction) |
| GET | `/api/v1/bookings/my` | Get own booking history |
| DELETE | `/api/v1/bookings/:id` | Cancel a booking |

### Seat Locks (Auth required)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/seats/lock` | Lock seats (Redis NX TTL 300s) |
| POST | `/api/v1/seats/release` | Release locked seats |

### Admin (Admin role required)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/admin/stats` | Overview counts |
| CRUD | `/api/admin/movies` | Manage movies |
| CRUD | `/api/admin/theaters` | Manage theaters |
| CRUD | `/api/admin/screens` | Manage screens |
| CRUD | `/api/admin/showtimes` | Manage showtimes |

---

## Local Development

### Prerequisites
- Node.js >= 18
- npm >= 9
- A [Neon](https://neon.tech) PostgreSQL database (free)
- An [Upstash](https://upstash.com) Redis instance (free)

### 1. Clone and install

```bash
git clone <repo-url>
cd MOVIE-TICKET

# Install backend dependencies
cd backend && npm install

# Install frontend dependencies
cd ../frontend && npm install
```

### 2. Configure environment

```bash
# backend/.env
cp backend/.env.example backend/.env
# Fill in DATABASE_URL and REDIS_URL from your cloud dashboards
# Replace JWT_SECRET with a strong random string:
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

```bash
# frontend/.env
VITE_API_BASE_URL=http://localhost:5001/api/v1
VITE_ADMIN_API_URL=http://localhost:5001/api/admin
```

> ⚠️ **macOS Note**: Port 5000 is permanently claimed by AirPlay Receiver.
> Always use port **5001** for the backend on macOS.

### 3. Set up database

```bash
cd backend
npx prisma db push          # Push schema to Neon
npx prisma db seed          # Seed with movies, theaters, sample data
```

### 4. Start servers

```bash
# Terminal 1 — Backend
cd backend && npm run dev
# ✅ Runs on http://localhost:5001

# Terminal 2 — Frontend
cd frontend && npm run dev
# ✅ Runs on http://localhost:5173
```

---

## Test Credentials

| Role | Email | Password |
|------|-------|----------|
| **Admin** | `admin@cinebook.com` | `Admin@123` |
| **User** | `john@example.com` | `User@123` |

---

## Deployment

### Backend → Render.com

1. Push code to GitHub
2. Create a **Web Service** on Render
3. Settings:
   - Root Directory: `backend`
   - Build Command: `npm install && npx prisma generate`
   - Start Command: `node server.js`
4. Add Environment Variables:
   ```
   NODE_ENV=production
   PORT=10000
   DATABASE_URL=<your neon connection string>
   REDIS_URL=<your upstash redis URL>
   JWT_SECRET=<your secret>
   JWT_EXPIRES_IN=7d
   CLIENT_URL=https://your-app.vercel.app
   BCRYPT_ROUNDS=12
   ```
5. After first deploy: Run the seed from Render Shell:
   ```bash
   npx prisma db seed
   ```

### Frontend → Vercel

1. Import the GitHub repo on Vercel
2. Settings:
   - Root Directory: `frontend`
   - Framework: Vite
3. Add Environment Variables:
   ```
   VITE_API_BASE_URL=https://your-backend.onrender.com/api/v1
   VITE_ADMIN_API_URL=https://your-backend.onrender.com/api/admin
   ```
4. Deploy

---

## Future Scope

### 1. Background Job Queue — BullMQ

**Problem**: Booking confirmation emails, PDF ticket generation, and seat expiry cleanup block the HTTP request or get lost on crash.

**Solution**: Add [BullMQ](https://docs.bullmq.io/) with Redis as the broker.

```
POST /bookings
  → insert DB record (PENDING)
  → push job to "bookings" queue
  → return 201 immediately

BullMQ Worker (separate process):
  → send confirmation email via SendGrid
  → generate PDF ticket
  → update status to CONFIRMED
  → notify user (WebSocket / push notification)
```

```
# Install
npm install bullmq
```

**Planned queues**:
| Queue | Jobs |
|-------|------|
| `bookings` | sendConfirmationEmail, generateTicketPDF |
| `notifications` | pushNotification, SMSAlert |
| `maintenance` | expireOldPendingBookings, cleanupRedisLocks |

---

### 2. Stripe Checkout — Payment Gateway

**Problem**: Bookings are created with status `PENDING`. There's no real money collection.

**Solution**: Add [Stripe](https://stripe.com/docs) Checkout sessions before confirming a booking.

```
Booking Flow with Stripe:

1. POST /bookings/intent   → create Stripe Payment Intent
                           → return { clientSecret, bookingDraftId }

2. Frontend: Stripe.js     → collect card, confirm payment
                           → Stripe webhook fires on success

3. POST /stripe/webhook    → verify signature
                           → update booking status to CONFIRMED
                           → release Redis seat locks
                           → enqueue BullMQ confirmation email job

4. If payment fails        → release locks immediately
                           → delete booking draft
```

```
# Install
npm install stripe
```

**Webhook events to handle**:
| Event | Action |
|-------|--------|
| `payment_intent.succeeded` | Confirm booking, send ticket |
| `payment_intent.payment_failed` | Release locks, notify user |
| `charge.refunded` | Mark booking CANCELLED |

---

### Other Improvements

| Feature | Description |
|---------|-------------|
| **WebSocket seat updates** | Real-time seat map with Socket.io — see lock/release instantly |
| **Seat expiry cron** | BullMQ job to cancel `PENDING` bookings after 15 min |
| **Refresh tokens** | Sliding sessions with separate short-lived access + long-lived refresh tokens |
| **Admin analytics** | Revenue charts, occupancy rates, top movies per city |
| **Multi-language** | i18n support (Hindi, Tamil, Telugu) |
| **CDN for posters** | Cloudflare R2 / AWS S3 for movie poster uploads |
| **Structured testing** | Jest + Supertest for API, React Testing Library for UI |
