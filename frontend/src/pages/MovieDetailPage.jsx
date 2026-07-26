import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { movieService } from "../services/movie.service";
import Loader from "../components/Loader";

function fmt(dt) {
  if (!dt) return "";
  return new Date(dt).toLocaleString("en-IN", {
    dateStyle: "medium", timeStyle: "short",
  });
}

function groupByDate(showtimes = []) {
  return showtimes.reduce((acc, st) => {
    const d = new Date(st.startTime).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
    if (!acc[d]) acc[d] = [];
    acc[d].push(st);
    return acc;
  }, {});
}

export default function MovieDetailPage() {
  const { id }           = useParams();
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");
  const [cityFilter, setCityFilter] = useState("");

  useEffect(() => {
    movieService.getById(id)
      .then((r) => setMovie(r))
      .catch(() => setError("Movie not found."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Loader />;
  if (error)   return <div className="page-container py-20 text-center text-[#8b8fa8]">{error}</div>;

  const filteredShowtimes = (movie.showtimes || []).filter((st) =>
    !cityFilter || st.screen?.theater?.city?.toLowerCase().includes(cityFilter.toLowerCase())
  );
  const grouped = groupByDate(filteredShowtimes);

  return (
    <div className="page-container py-10">
      {/* Back */}
      <Link to="/movies" className="text-sm text-[#8b8fa8] hover:text-white mb-6 inline-flex items-center gap-1">
        ← Back to Movies
      </Link>

      {/* Hero row */}
      <div className="flex flex-col md:flex-row gap-8 mt-4">
        {/* Poster */}
        <div className="shrink-0 w-full md:w-52 aspect-[2/3] rounded-xl overflow-hidden bg-[#1a1d27]">
          {movie.posterUrl ? (
            <img src={movie.posterUrl} alt={movie.title} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-4xl">🎬</div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 space-y-4">
          <h1 className="text-3xl font-bold text-[#e8eaf0]">{movie.title}</h1>

          <div className="flex flex-wrap gap-2 items-center">
            <span className="badge-indigo">{movie.genre}</span>
            <span className="text-sm text-[#8b8fa8]">{movie.duration} min</span>
            {movie.language && <span className="text-sm text-[#8b8fa8]">· {movie.language}</span>}
            {movie.rating && (
              <span className="text-yellow-400 text-sm font-medium">★ {Number(movie.rating).toFixed(1)}</span>
            )}
          </div>

          {movie.releaseDate && (
            <p className="text-sm text-[#8b8fa8]">
              Release: {new Date(movie.releaseDate).toLocaleDateString("en-IN", { dateStyle: "long" })}
            </p>
          )}

          <p className="text-sm text-[#8b8fa8] leading-relaxed max-w-2xl">{movie.description}</p>
        </div>
      </div>

      {/* Showtimes */}
      <section className="mt-12">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <h2 className="section-title">Showtimes</h2>
          <input
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            placeholder="Filter by city…"
            className="input text-sm w-auto"
          />
        </div>

        {Object.keys(grouped).length === 0 ? (
          <div className="card p-8 text-center text-[#8b8fa8]">
            No upcoming showtimes{cityFilter ? ` in "${cityFilter}"` : ""}.
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(grouped).map(([date, sts]) => (
              <div key={date}>
                <p className="text-xs text-[#8b8fa8] font-medium uppercase tracking-widest mb-3">{date}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {sts.map((st) => (
                    <div key={st.id} className="card p-4 flex flex-col gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#e8eaf0]">
                          {new Date(st.startTime).toLocaleTimeString("en-IN", { timeStyle: "short" })}
                          {" – "}
                          {new Date(st.endTime).toLocaleTimeString("en-IN", { timeStyle: "short" })}
                        </p>
                        <p className="text-xs text-[#8b8fa8] mt-0.5">
                          {st.screen?.theater?.name} · {st.screen?.theater?.city}
                        </p>
                        <p className="text-xs text-[#8b8fa8]">Screen: {st.screen?.name}</p>
                      </div>
                      <div className="flex items-center justify-between">
                        {st._count?.bookings !== undefined && (
                          <span className="text-xs text-[#8b8fa8]">
                            {(st.screen?.totalSeats || 0) - (st._count?.bookings || 0)} seats left
                          </span>
                        )}
                        <Link to={`/book/${st.id}`} className="btn-primary btn-sm ml-auto">
                          Book
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
