import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { movieService } from "../services/movie.service";
import MovieCard from "../components/MovieCard";
import Loader from "../components/Loader";

const GENRES = ["", "ACTION","COMEDY","DRAMA","HORROR","ROMANCE","THRILLER","SCIFI","ANIMATION","DOCUMENTARY","OTHER"];

export default function MoviesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [movies, setMovies]   = useState([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);

  const genre  = searchParams.get("genre")  || "";
  const search = searchParams.get("search") || "";
  const city   = searchParams.get("city")   || "";
  const page   = Number(searchParams.get("page") || 1);

  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => {
    setLoading(true);
    const params = { page, limit: 12 };
    if (genre)  params.genre  = genre;
    if (search) params.search = search;
    if (city)   params.city   = city;

    movieService.getAll(params)
      .then((r) => { setMovies(r.movies || []); setTotal(r.total || 0); })
      .catch(() => setMovies([]))
      .finally(() => setLoading(false));
  }, [genre, search, city, page]);

  const update = (key, val) => {
    const next = new URLSearchParams(searchParams);
    val ? next.set(key, val) : next.delete(key);
    next.delete("page");
    setSearchParams(next);
  };

  return (
    <div className="page-container py-10">
      <h1 className="section-title mb-6">Movies</h1>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-8">
        {/* Search */}
        <form onSubmit={(e) => { e.preventDefault(); update("search", searchInput); }}
          className="flex gap-2 flex-1 min-w-[180px]">
          <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by title…" className="input text-sm flex-1" />
          <button type="submit" className="btn-secondary btn-sm shrink-0">Search</button>
        </form>

        {/* Genre */}
        <select value={genre} onChange={(e) => update("genre", e.target.value)}
          className="input text-sm w-auto min-w-[130px]">
          {GENRES.map((g) => <option key={g} value={g}>{g || "All Genres"}</option>)}
        </select>

        {/* City */}
        <input value={city}
          onChange={(e) => update("city", e.target.value)}
          placeholder="Filter by city…"
          className="input text-sm w-auto min-w-[140px]" />
      </div>

      {/* Active filters */}
      {(genre || search || city) && (
        <div className="flex gap-2 mb-6 flex-wrap">
          {genre  && <span className="badge-indigo">{genre} <button className="ml-1 hover:text-white" onClick={() => update("genre","")}>✕</button></span>}
          {search && <span className="badge-gray">"{search}" <button className="ml-1 hover:text-white" onClick={() => update("search","")}>✕</button></span>}
          {city   && <span className="badge-green">{city} <button className="ml-1 hover:text-white" onClick={() => update("city","")}>✕</button></span>}
        </div>
      )}

      {loading ? <Loader /> : movies.length === 0 ? (
        <div className="text-center py-16 text-[#8b8fa8]">No movies found.</div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mb-8">
            {movies.map((m) => <MovieCard key={m.id} movie={m} />)}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#8b8fa8]">
              Showing {(page - 1) * 12 + 1}–{Math.min(page * 12, total)} of {total}
            </p>
            <div className="flex gap-2">
              {page > 1 && (
                <button onClick={() => update("page", page - 1)} className="btn-secondary btn-sm">← Prev</button>
              )}
              {page * 12 < total && (
                <button onClick={() => update("page", page + 1)} className="btn-secondary btn-sm">Next →</button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
