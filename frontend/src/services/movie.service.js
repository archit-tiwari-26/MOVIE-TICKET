import api from "./api";

export const movieService = {
  /**
   * Get all movies. API returns { success, data: Movie[] }
   * Some endpoints return { success, data: { movies, total } } — normalised here.
   */
  getAll: (params = {}) =>
    api.get("/movies", { params }).then((r) => {
      const payload = r.data?.data;
      // Backend returns array directly OR { movies, total } object
      if (Array.isArray(payload)) {
        return { movies: payload, total: payload.length };
      }
      return { movies: payload?.movies || [], total: payload?.total || 0 };
    }),

  getById: (id, params = {}) =>
    api.get(`/movies/${id}`, { params }).then((r) => r.data?.data || r.data),

  getShowtimes: (params = {}) =>
    api.get("/showtimes", { params }).then((r) => r.data?.data || r.data),

  getShowtimeById: (id) =>
    api.get(`/showtimes/${id}`).then((r) => r.data?.data || r.data),

  getShowtimeSeats: (showtimeId) =>
    api.get(`/showtimes/${showtimeId}/seats`).then((r) => r.data?.data || r.data),
};
