import { Link } from "react-router-dom";

const GENRE_COLORS = {
  ACTION:      "badge-red",
  COMEDY:      "badge-yellow",
  DRAMA:       "badge-indigo",
  HORROR:      "badge-red",
  ROMANCE:     "badge-yellow",
  THRILLER:    "badge-indigo",
  SCIFI:       "badge-indigo",
  ANIMATION:   "badge-green",
  DOCUMENTARY: "badge-gray",
  OTHER:       "badge-gray",
};

export default function MovieCard({ movie }) {
  const genreClass = GENRE_COLORS[movie.genre] || "badge-gray";

  return (
    <Link to={`/movies/${movie.id}`} className="block group">
      <div className="card-hover overflow-hidden h-full flex flex-col">
        {/* Poster */}
        <div className="aspect-[2/3] bg-[#0f1117] overflow-hidden">
          {movie.posterUrl ? (
            <img
              src={movie.posterUrl}
              alt={movie.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="text-4xl">🎬</span>
            </div>
          )}
        </div>

        {/* Info */}
        <div className="p-4 flex flex-col gap-2 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-[#e8eaf0] text-sm leading-tight line-clamp-2 flex-1">
              {movie.title}
            </h3>
            {movie.rating && (
              <span className="text-xs text-yellow-400 font-medium whitespace-nowrap">
                ★ {Number(movie.rating).toFixed(1)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className={genreClass}>{movie.genre}</span>
            <span className="text-xs text-[#8b8fa8]">{movie.duration} min</span>
          </div>

          {movie.language && (
            <p className="text-xs text-[#8b8fa8]">{movie.language}</p>
          )}
        </div>
      </div>
    </Link>
  );
}
