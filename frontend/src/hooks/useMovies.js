/**
 * useMovies.js — data-fetching hook for movie lists and details.
 *
 * Keeps filter params in sync with URL search params (optional).
 * All API errors are normalized via errorParser.
 */

import { useState, useEffect, useCallback } from "react";
import { movieService }  from "../services/movie.service";
import { parseError }    from "../utils/errorParser";

/**
 * Fetch a paginated list of movies.
 * @param {object} initialParams — e.g. { genre, city, search, page, limit }
 */
export function useMovieList(initialParams = {}) {
  const [movies, setMovies]   = useState([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");
  const [params, setParams]   = useState({ limit: 12, page: 1, ...initialParams });

  const fetch = useCallback(async (overrides = {}) => {
    const p = { ...params, ...overrides };
    setLoading(true);
    setError("");
    try {
      const res = await movieService.getAll(p);
      setMovies(res.movies || []);
      setTotal(res.total  || 0);
    } catch (err) {
      setError(parseError(err, "Failed to load movies."));
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => { fetch(); }, [fetch]);

  return { movies, total, loading, error, params, setParams, refetch: fetch };
}

/**
 * Fetch a single movie by ID (with grouped showtimes).
 * @param {string} movieId
 */
export function useMovieDetail(movieId) {
  const [movie, setMovie]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");

  useEffect(() => {
    if (!movieId) return;
    setLoading(true);
    setError("");
    movieService.getById(movieId)
      .then((res) => setMovie(res))
      .catch((err) => setError(parseError(err, "Movie not found.")))
      .finally(() => setLoading(false));
  }, [movieId]);

  return { movie, loading, error };
}

// Default export for backward compatibility with the stub
export default { useMovieList, useMovieDetail };
