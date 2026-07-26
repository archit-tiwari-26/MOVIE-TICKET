import api from "./api";
import { adminApi } from "./api";

// ─── Booking ───────────────────────────────────────────────────────────────────
export const bookingService = {
  /** Create a booking — body: { showtimeId, seatIds[] } */
  create: (data) =>
    api.post("/bookings", data).then((r) => r.data),

  /** Get paginated booking history for the logged-in user */
  getMyBookings: (params = {}) =>
    api.get("/bookings/my", { params }).then((r) => r.data),

  /** Get a single booking by ID */
  getById: (id) =>
    api.get(`/bookings/${id}`).then((r) => r.data),

  /** Cancel a booking */
  cancel: (id) =>
    api.delete(`/bookings/${id}`).then((r) => r.data),
};

// ─── Seat Locking ──────────────────────────────────────────────────────────────
export const seatService = {
  /**
   * Lock one or more seats for this user's checkout window (TTL 300s).
   * Call this when the user SELECTS a seat on the seat map.
   *
   * @param {string}   showtimeId
   * @param {string[]} seatIds
   */
  lock: (showtimeId, seatIds) =>
    api.post("/seats/lock", { showtimeId, seatIds }).then((r) => r.data),

  /**
   * Release locks — call when the user DE-SELECTS a seat or navigates away.
   *
   * @param {string}   showtimeId
   * @param {string[]} seatIds
   */
  release: (showtimeId, seatIds) =>
    api.post("/seats/release", { showtimeId, seatIds }).then((r) => r.data),
};

// ─── Admin ─────────────────────────────────────────────────────────────────────
export const adminService = {
  /** Overall stats for the dashboard overview card */
  stats: () =>
    adminApi.get("/stats").then((r) => r.data),

  // Movies
  getMovies:   (p)      => adminApi.get("/movies", { params: p }).then((r) => r.data),
  createMovie: (data)   => adminApi.post("/movies", data).then((r) => r.data),
  updateMovie: (id, d)  => adminApi.put(`/movies/${id}`, d).then((r) => r.data),
  deleteMovie: (id)     => adminApi.delete(`/movies/${id}`).then((r) => r.data),

  // Theaters
  getTheaters:    (p)      => adminApi.get("/theaters", { params: p }).then((r) => r.data),
  createTheater:  (data)   => adminApi.post("/theaters", data).then((r) => r.data),

  // Screens
  getScreens:   (p)     => adminApi.get("/screens", { params: p }).then((r) => r.data),
  createScreen: (data)  => adminApi.post("/screens", data).then((r) => r.data),

  // Showtimes
  getShowtimes:   (p)     => adminApi.get("/showtimes", { params: p }).then((r) => r.data),
  createShowtime: (data)  => adminApi.post("/showtimes", data).then((r) => r.data),
  updateShowtime: (id, d) => adminApi.put(`/showtimes/${id}`, d).then((r) => r.data),
  deleteShowtime: (id)    => adminApi.delete(`/showtimes/${id}`).then((r) => r.data),
};
