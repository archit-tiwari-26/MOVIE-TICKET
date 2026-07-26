/**
 * prisma/seed.js
 * Seed the database with initial data:
 *   - 1 admin user + 1 regular user
 *   - 2 theaters
 *   - 5 movies
 *
 * Run: npx prisma db seed
 */

const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

// ─── Seed Data ────────────────────────────────────────────────────────────────

const movies = [
  {
    title: "Inception",
    description:
      "A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.",
    duration: 148,
    genre: "SCIFI",
    language: "English",
    rating: 8.8,
    posterUrl: "https://image.tmdb.org/t/p/w500/9gk7adHYeDvHkCSEqAvQNLV5Uge.jpg",
    releaseDate: new Date("2010-07-16"),
  },
  {
    title: "The Dark Knight",
    description:
      "When the menace known as the Joker wreaks havoc and chaos on the people of Gotham, Batman must accept one of the greatest psychological and physical tests of his ability to fight injustice.",
    duration: 152,
    genre: "ACTION",
    language: "English",
    rating: 9.0,
    posterUrl: "https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
    releaseDate: new Date("2008-07-18"),
  },
  {
    title: "Interstellar",
    description:
      "A team of explorers travel through a wormhole in space in an attempt to ensure humanity's survival.",
    duration: 169,
    genre: "SCIFI",
    language: "English",
    rating: 8.7,
    posterUrl: "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    releaseDate: new Date("2014-11-07"),
  },
  {
    title: "Pushpa: The Rule",
    description:
      "Pushpa Raj expands his red sandalwood smuggling empire while facing dangerous rivals and corrupt officials.",
    duration: 190,
    genre: "ACTION",
    language: "Telugu",
    rating: 7.5,
    posterUrl: "https://image.tmdb.org/t/p/w500/aosm8NMQ3UyoBVpSxyimorCQykC.jpg",
    releaseDate: new Date("2024-12-05"),
  },
  {
    title: "Inside Out 2",
    description:
      "Joy, Sadness, Anger, Fear and Disgust are joined by a new emotion — Anxiety — as Riley enters the turbulent teen years.",
    duration: 100,
    genre: "ANIMATION",
    language: "English",
    rating: 7.8,
    posterUrl: "https://image.tmdb.org/t/p/w500/vpnVM9B6NMmQpWeZvzLvDESb2QY.jpg",
    releaseDate: new Date("2024-06-14"),
  },
];

// ─── Main Seed Function ───────────────────────────────────────────────────────

async function main() {
  console.log("🌱 Starting database seed...\n");

  // ── 1. Users ──────────────────────────────────────────────────────────────
  const hashedAdminPass = await bcrypt.hash("Admin@123", 12);
  const hashedUserPass  = await bcrypt.hash("User@123", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@cinebook.com" },
    update: {},
    create: {
      name:     "CineBook Admin",
      email:    "admin@cinebook.com",
      password: hashedAdminPass,
      role:     "ADMIN",
    },
  });

  const user = await prisma.user.upsert({
    where: { email: "john@example.com" },
    update: {},
    create: {
      name:     "John Doe",
      email:    "john@example.com",
      password: hashedUserPass,
      role:     "USER",
    },
  });

  console.log(`✅ Users created: ${admin.email}, ${user.email}`);

  // ── 2. Theaters ───────────────────────────────────────────────────────────
  const theater1 = await prisma.theater.upsert({
    where:  { id: "theater-pvr-mumbai" },
    update: {},
    create: {
      id:      "theater-pvr-mumbai",
      name:    "PVR Cinemas",
      city:    "Mumbai",
      address: "Linking Road, Bandra West, Mumbai - 400050",
      phone:   "+91-22-4000-1234",
    },
  });

  const theater2 = await prisma.theater.upsert({
    where:  { id: "theater-inox-delhi" },
    update: {},
    create: {
      id:      "theater-inox-delhi",
      name:    "INOX Leisure",
      city:    "Delhi",
      address: "Select Citywalk Mall, Saket, New Delhi - 110017",
      phone:   "+91-11-4000-5678",
    },
  });

  console.log(`✅ Theaters created: ${theater1.name} (${theater1.city}), ${theater2.name} (${theater2.city})`);

  // ── 3. Movies ─────────────────────────────────────────────────────────────
  const createdMovies = [];
  for (const movie of movies) {
    const created = await prisma.movie.upsert({
      where:  { id: `movie-${movie.title.toLowerCase().replace(/[^a-z0-9]/g, "-")}` },
      update: {},
      create: {
        id: `movie-${movie.title.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
        ...movie,
      },
    });
    createdMovies.push(created);
  }

  console.log(`✅ Movies created: ${createdMovies.map((m) => m.title).join(", ")}`);

  // ─── Summary ────────────────────────────────────────────────────────────────
  console.log("\n📊 Seed Summary:");
  console.log(`   Users     : ${await prisma.user.count()}`);
  console.log(`   Movies    : ${await prisma.movie.count()}`);
  console.log(`   Theaters  : ${await prisma.theater.count()}`);
  console.log(`   Screens   : ${await prisma.screen.count()}`);
  console.log(`   Seats     : ${await prisma.seat.count()}`);
  console.log(`   Showtimes : ${await prisma.showtime.count()}`);
  console.log(`   Bookings  : ${await prisma.booking.count()}`);
  console.log("\n🎉 Seed complete!\n");

  console.log("🔑 Test Credentials:");
  console.log("   Admin → admin@cinebook.com  / Admin@123");
  console.log("   User  → john@example.com    / User@123");
}

// ─── Run ─────────────────────────────────────────────────────────────────────

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
