import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { movieService } from "../services/movie.service";
import MovieCard from "../components/MovieCard";
import Loader from "../components/Loader";

const GENRES = ["ACTION","COMEDY","DRAMA","HORROR","ROMANCE","THRILLER","SCIFI","ANIMATION","DOCUMENTARY","OTHER"];

export default function HomePage() {
  const [movies, setMovies]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [city, setCity]         = useState("");
  const [cityInput, setCityInput] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    setLoading(true);
    const params = { limit: 8 };
    if (city) params.city = city;
    movieService.getAll(params)
      .then((r) => setMovies(r.movies || []))
      .catch(() => setMovies([]))
      .finally(() => setLoading(false));
  }, [city]);

  const handleCitySearch = (e) => {
    e.preventDefault();
    setCity(cityInput.trim());
  };

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-[#2a2d3a] bg-gradient-to-b from-[#12152a] to-[#0f1117]">
        <div className="page-container py-20 text-center">
          <h1 className="text-4xl sm:text-5xl font-bold text-[#e8eaf0] mb-4">
            Book Your Cinema Experience
          </h1>
          <p className="text-lg text-[#8b8fa8] mb-8 max-w-xl mx-auto">
            Discover the latest films, choose your seats and enjoy the show.
          </p>

          {/* City search */}
          <form onSubmit={handleCitySearch} className="flex items-center gap-2 max-w-md mx-auto">
            <input
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="Search movies by city…"
              className="input flex-1"
            />
            <button type="submit" className="btn-primary shrink-0">Search</button>
          </form>

          {city && (
            <div className="mt-3 flex items-center justify-center gap-2 text-sm">
              <span className="text-[#8b8fa8]">Showing results in</span>
              <span className="badge-indigo">{city}</span>
              <button onClick={() => { setCity(""); setCityInput(""); }}
                className="text-[#8b8fa8] hover:text-white text-xs ml-1">✕ Clear</button>
            </div>
          )}
        </div>
      </section>

      {/* Genre quick-filter */}
      <section className="border-b border-[#2a2d3a]">
        <div className="page-container py-4">
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
            {GENRES.map((g) => (
              <button key={g} onClick={() => navigate(`/movies?genre=${g}`)}
                className="btn-secondary btn-sm shrink-0 text-xs">
                {g}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Now Showing */}
      <section className="page-container py-12">
        <div className="flex items-center justify-between mb-6">
          <h2 className="section-title">{city ? `Now Showing in ${city}` : "Now Showing"}</h2>
          <Link to="/movies" className="text-sm text-indigo-400 hover:text-indigo-300">View all →</Link>
        </div>

        {loading ? (
          <Loader />
        ) : movies.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-[#8b8fa8]">{city ? `No movies found in ${city}.` : "No movies available."}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {movies.map((m) => <MovieCard key={m.id} movie={m} />)}
          </div>
        )}
      </section>
    </div>
  );
}
