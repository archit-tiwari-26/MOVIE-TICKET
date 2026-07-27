import { useState, useEffect } from "react";
import { adminService } from "../services/booking.service";
import Loader from "../components/Loader";

/* ─── Stat Card ─────────────────────────────────────────────────────────────── */
function StatCard({ label, value, icon, color = "text-indigo-400" }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-[#8b8fa8] uppercase tracking-wide">{label}</p>
        <span className="text-xl">{icon}</span>
      </div>
      <p className={`text-3xl font-bold ${color}`}>{value ?? "–"}</p>
    </div>
  );
}

/* ─── Section Header ─────────────────────────────────────────────────────────── */
function SectionHeader({ title, action }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-lg font-semibold text-[#e8eaf0]">{title}</h2>
      {action}
    </div>
  );
}

/* ─── Tab ────────────────────────────────────────────────────────────────────── */
const TABS = ["Overview", "Movies", "Theaters", "Screens", "Showtimes"];

export default function AdminDashboard() {
  const [tab, setTab]         = useState("Overview");
  const [stats, setStats]     = useState(null);
  const [movies, setMovies]   = useState([]);
  const [theaters, setTheaters] = useState([]);
  const [screens, setScreens]   = useState([]);
  const [showtimes, setShowtimes] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState("");

  /* ── Forms ──────────────────────────────────────────────────────────────── */
  const [newMovie, setNewMovie] = useState({
    title: "",
    description: "",
    duration: "",
    genre: "ACTION",
    posterUrl: "",
    language: "English",
    rating: "",
    releaseDate: "",
  });
  const [newTheater, setNewTheater] = useState({ name: "", city: "", address: "", phone: "" });
  const [newScreen, setNewScreen] = useState({ name: "", theaterId: "", totalSeats: "" });
  const [newShowtime, setNewShowtime] = useState({ movieId: "", screenId: "", startTime: "" });
  const [submitting, setSubmitting]   = useState(false);
  const [formMsg, setFormMsg]         = useState("");
  const [movieFormMsg, setMovieFormMsg] = useState("");
  const [theaterFormMsg, setTheaterFormMsg] = useState("");
  const [screenFormMsg, setScreenFormMsg] = useState("");

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [s, m, t, sc, sh] = await Promise.all([
        adminService.stats(),
        adminService.getMovies({ limit: 50 }),
        adminService.getTheaters({ limit: 50 }),
        adminService.getScreens({ limit: 50 }),
        adminService.getShowtimes({ limit: 50 }),
      ]);
      setStats(s.data);
      setMovies(Array.isArray(m.data) ? m.data : m.data?.movies || []);
      setTheaters(Array.isArray(t.data) ? t.data : t.data?.theaters || []);
      setScreens(Array.isArray(sc.data) ? sc.data : sc.data?.screens || []);
      setShowtimes(Array.isArray(sh.data) ? sh.data : sh.data?.showtimes || []);
    } catch {
      setError("Failed to load admin data. Make sure you are logged in as Admin.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleCreateMovie = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMovieFormMsg("");
    try {
      await adminService.createMovie(newMovie);
      setMovieFormMsg("✓ Movie created successfully.");
      setNewMovie({
        title: "",
        description: "",
        duration: "",
        genre: "ACTION",
        posterUrl: "",
        language: "English",
        rating: "",
        releaseDate: "",
      });
      // Refresh list
      const m = await adminService.getMovies({ limit: 50 });
      setMovies(Array.isArray(m.data) ? m.data : m.data?.movies || []);
    } catch (err) {
      setMovieFormMsg(err.response?.data?.message || "Failed to create movie.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateTheater = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setTheaterFormMsg("");
    try {
      await adminService.createTheater(newTheater);
      setTheaterFormMsg("✓ Theater created successfully.");
      setNewTheater({ name: "", city: "", address: "", phone: "" });
      const t = await adminService.getTheaters({ limit: 50 });
      setTheaters(Array.isArray(t.data) ? t.data : t.data?.theaters || []);
    } catch (err) {
      setTheaterFormMsg(err.response?.data?.message || "Failed to create theater.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateScreen = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setScreenFormMsg("");
    try {
      await adminService.createScreen({
        ...newScreen,
        totalSeats: Number(newScreen.totalSeats)
      });
      setScreenFormMsg("✓ Screen created successfully.");
      setNewScreen({ name: "", theaterId: "", totalSeats: "" });
      const sc = await adminService.getScreens({ limit: 50 });
      setScreens(Array.isArray(sc.data) ? sc.data : sc.data?.screens || []);
    } catch (err) {
      setScreenFormMsg(err.response?.data?.message || "Failed to create screen.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateShowtime = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormMsg("");
    try {
      // Convert datetime-local value (local time, no tz) → full ISO string (with UTC offset)
      // so the backend receives "2026-07-27T10:00:00.000Z" instead of "2026-07-27T15:30"
      const startTimeISO = new Date(newShowtime.startTime).toISOString();
      await adminService.createShowtime({ ...newShowtime, startTime: startTimeISO });
      setFormMsg("✓ Showtime created successfully.");
      setNewShowtime({ movieId: "", screenId: "", startTime: "" });
      const sh = await adminService.getShowtimes({ limit: 50 });
      setShowtimes(Array.isArray(sh.data) ? sh.data : sh.data?.showtimes || []);
    } catch (err) {
      setFormMsg(err.response?.data?.message || "Failed to create showtime.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteShowtime = async (id) => {
    if (!confirm("Cancel this showtime?")) return;
    try {
      await adminService.deleteShowtime(id);
      setShowtimes((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete.");
    }
  };

  if (loading) return <Loader text="Loading dashboard…" />;

  return (
    <div className="page-container py-10">
      <h1 className="section-title mb-2">Admin Dashboard</h1>
      <p className="text-sm text-[#8b8fa8] mb-8">Manage movies, theaters, screens and showtimes.</p>

      {error && (
        <div className="mb-6 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">{error}</div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[#2a2d3a] mb-8 overflow-x-auto">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium shrink-0 border-b-2 transition-colors ${
              tab === t
                ? "border-indigo-500 text-indigo-400"
                : "border-transparent text-[#8b8fa8] hover:text-[#e8eaf0]"
            }`}>
            {t}
          </button>
        ))}
      </div>

      {/* ── Overview ────────────────────────────────────────────────────────── */}
      {tab === "Overview" && stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard label="Users"     value={stats.users}             icon="👤" />
          <StatCard label="Movies"    value={stats.movies}            icon="🎬" color="text-purple-400" />
          <StatCard label="Theaters"  value={stats.theaters}          icon="🏢" color="text-blue-400"   />
          <StatCard label="Screens"   value={stats.screens}           icon="📺" color="text-cyan-400"   />
          <StatCard label="Showtimes" value={stats.upcomingShowtimes} icon="🕐" color="text-green-400"  />
          <StatCard label="Bookings"  value={stats.confirmedBookings} icon="🎟" color="text-yellow-400" />
        </div>
      )}

      {/* ── Movies tab ──────────────────────────────────────────────────────── */}
      {tab === "Movies" && (
        <div className="space-y-6">
          {/* Create Movie form */}
          <div className="card p-6">
            <h3 className="font-semibold text-[#e8eaf0] mb-4">Create Movie</h3>
            <form onSubmit={handleCreateMovie} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="label">Title</label>
                <input required type="text" value={newMovie.title}
                  onChange={(e) => setNewMovie({ ...newMovie, title: e.target.value })}
                  placeholder="e.g. Inception" className="input text-sm" />
              </div>
              <div>
                <label className="label">Genre</label>
                <select value={newMovie.genre}
                  onChange={(e) => setNewMovie({ ...newMovie, genre: e.target.value })}
                  required className="input text-sm">
                  {["ACTION","COMEDY","DRAMA","HORROR","ROMANCE","THRILLER","SCIFI","ANIMATION","DOCUMENTARY","OTHER"].map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Duration (min)</label>
                <input required type="number" min="1" max="600" value={newMovie.duration}
                  onChange={(e) => setNewMovie({ ...newMovie, duration: e.target.value })}
                  placeholder="e.g. 148" className="input text-sm" />
              </div>
              <div>
                <label className="label">Language</label>
                <input type="text" value={newMovie.language}
                  onChange={(e) => setNewMovie({ ...newMovie, language: e.target.value })}
                  placeholder="e.g. English" className="input text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Description</label>
                <textarea required value={newMovie.description}
                  onChange={(e) => setNewMovie({ ...newMovie, description: e.target.value })}
                  placeholder="Movie summary..." rows="2" className="input text-sm" style={{ resize: 'none' }} />
              </div>
              <div>
                <label className="label">Poster URL</label>
                <input type="url" value={newMovie.posterUrl}
                  onChange={(e) => setNewMovie({ ...newMovie, posterUrl: e.target.value })}
                  placeholder="https://..." className="input text-sm" />
              </div>
              <div>
                <label className="label">Rating (0-10)</label>
                <input type="number" min="0" max="10" step="0.1" value={newMovie.rating}
                  onChange={(e) => setNewMovie({ ...newMovie, rating: e.target.value })}
                  placeholder="e.g. 8.8" className="input text-sm" />
              </div>
              <div>
                <label className="label">Release Date</label>
                <input type="date" value={newMovie.releaseDate}
                  onChange={(e) => setNewMovie({ ...newMovie, releaseDate: e.target.value })}
                  className="input text-sm" />
              </div>
              <div className="sm:col-span-2 md:col-span-4 mt-2">
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? "Creating..." : "Create Movie"}
                </button>
                {movieFormMsg && (
                  <span className={`ml-3 text-sm ${movieFormMsg.startsWith("✓") ? "text-green-400" : "text-red-400"}`}>
                    {movieFormMsg}
                  </span>
                )}
              </div>
            </form>
          </div>

          <div>
            <SectionHeader title={`Movies (${movies.length})`} />
            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#2a2d3a]">
                    <th className="text-left px-4 py-3 text-xs text-[#8b8fa8] uppercase tracking-wide">Title</th>
                    <th className="text-left px-4 py-3 text-xs text-[#8b8fa8] uppercase tracking-wide hidden sm:table-cell">Genre</th>
                    <th className="text-left px-4 py-3 text-xs text-[#8b8fa8] uppercase tracking-wide hidden md:table-cell">Duration</th>
                    <th className="text-left px-4 py-3 text-xs text-[#8b8fa8] uppercase tracking-wide">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {movies.map((m) => (
                    <tr key={m.id} className="border-b border-[#2a2d3a] last:border-0 hover:bg-[#22253a]">
                      <td className="px-4 py-3 font-medium text-[#e8eaf0]">{m.title}</td>
                      <td className="px-4 py-3 text-[#8b8fa8] hidden sm:table-cell">{m.genre}</td>
                      <td className="px-4 py-3 text-[#8b8fa8] hidden md:table-cell">{m.duration} min</td>
                      <td className="px-4 py-3">
                        <span className={m.isActive ? "badge-green" : "badge-red"}>{m.isActive ? "Active" : "Inactive"}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {movies.length === 0 && <p className="p-6 text-center text-[#8b8fa8]">No movies.</p>}
            </div>
          </div>
        </div>
      )}

      {/* ── Theaters tab ────────────────────────────────────────────────────── */}
      {tab === "Theaters" && (
        <div className="space-y-6">
          {/* Create Theater Form */}
          <div className="card p-6">
            <h3 className="font-semibold text-[#e8eaf0] mb-4">Create Theater</h3>
            <form onSubmit={handleCreateTheater} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="label">Theater Name</label>
                <input required type="text" value={newTheater.name}
                  onChange={(e) => setNewTheater({ ...newTheater, name: e.target.value })}
                  placeholder="e.g. IMAX Cinema" className="input text-sm" />
              </div>
              <div>
                <label className="label">City</label>
                <input required type="text" value={newTheater.city}
                  onChange={(e) => setNewTheater({ ...newTheater, city: e.target.value })}
                  placeholder="e.g. Mumbai" className="input text-sm" />
              </div>
              <div>
                <label className="label">Address</label>
                <input required type="text" value={newTheater.address}
                  onChange={(e) => setNewTheater({ ...newTheater, address: e.target.value })}
                  placeholder="e.g. Mall Road" className="input text-sm" />
              </div>
              <div>
                <label className="label">Phone (Optional)</label>
                <input type="text" value={newTheater.phone}
                  onChange={(e) => setNewTheater({ ...newTheater, phone: e.target.value })}
                  placeholder="e.g. 022-123456" className="input text-sm" />
              </div>
              <div className="sm:col-span-2 md:col-span-4 mt-2">
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? "Creating..." : "Create Theater"}
                </button>
                {theaterFormMsg && (
                  <span className={`ml-3 text-sm ${theaterFormMsg.startsWith("✓") ? "text-green-400" : "text-red-400"}`}>
                    {theaterFormMsg}
                  </span>
                )}
              </div>
            </form>
          </div>

          <div>
            <SectionHeader title={`Theaters (${theaters.length})`} />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {theaters.map((t) => (
                <div key={t.id} className="card p-4">
                  <p className="font-medium text-[#e8eaf0]">{t.name}</p>
                  <p className="text-xs text-[#8b8fa8] mt-1">{t.city} · {t.address}</p>
                  <p className="text-xs text-[#8b8fa8] mt-1">
                    {t._count?.screens ?? t.screens?.length ?? 0} screen(s)
                  </p>
                </div>
              ))}
              {theaters.length === 0 && <p className="text-[#8b8fa8]">No theaters.</p>}
            </div>
          </div>
        </div>
      )}

      {/* ── Screens tab ─────────────────────────────────────────────────────── */}
      {tab === "Screens" && (
        <div className="space-y-6">
          {/* Create Screen Form */}
          <div className="card p-6">
            <h3 className="font-semibold text-[#e8eaf0] mb-4">Create Screen</h3>
            <form onSubmit={handleCreateScreen} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="label">Screen Name</label>
                <input required type="text" value={newScreen.name}
                  onChange={(e) => setNewScreen({ ...newScreen, name: e.target.value })}
                  placeholder="e.g. Audi 1 / Screen Gold" className="input text-sm" />
              </div>
              <div>
                <label className="label">Theater</label>
                <select required value={newScreen.theaterId}
                  onChange={(e) => setNewScreen({ ...newScreen, theaterId: e.target.value })}
                  className="input text-sm">
                  <option value="">Select theater…</option>
                  {theaters.map((t) => (
                    <option key={t.id} value={t.id}>{t.name} ({t.city})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Total Seats (Auto-generated)</label>
                <input required type="number" min="10" max="200" value={newScreen.totalSeats}
                  onChange={(e) => setNewScreen({ ...newScreen, totalSeats: e.target.value })}
                  placeholder="e.g. 30" className="input text-sm" />
              </div>
              <div className="sm:col-span-3 mt-2">
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? "Creating..." : "Create Screen"}
                </button>
                {screenFormMsg && (
                  <span className={`ml-3 text-sm ${screenFormMsg.startsWith("✓") ? "text-green-400" : "text-red-400"}`}>
                    {screenFormMsg}
                  </span>
                )}
              </div>
            </form>
          </div>

          <div>
            <SectionHeader title={`Screens (${screens.length})`} />
            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#2a2d3a]">
                    <th className="text-left px-4 py-3 text-xs text-[#8b8fa8] uppercase tracking-wide">Name</th>
                    <th className="text-left px-4 py-3 text-xs text-[#8b8fa8] uppercase tracking-wide hidden sm:table-cell">Theater</th>
                    <th className="text-left px-4 py-3 text-xs text-[#8b8fa8] uppercase tracking-wide">Seats</th>
                  </tr>
                </thead>
                <tbody>
                  {screens.map((s) => (
                    <tr key={s.id} className="border-b border-[#2a2d3a] last:border-0 hover:bg-[#22253a]">
                      <td className="px-4 py-3 text-[#e8eaf0]">{s.name}</td>
                      <td className="px-4 py-3 text-[#8b8fa8] hidden sm:table-cell">{s.theater?.name}</td>
                      <td className="px-4 py-3 text-[#8b8fa8]">{s.totalSeats}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {screens.length === 0 && <p className="p-6 text-center text-[#8b8fa8]">No screens.</p>}
            </div>
          </div>
        </div>
      )}

      {/* ── Showtimes tab ───────────────────────────────────────────────────── */}
      {tab === "Showtimes" && (
        <div className="space-y-8">
          {/* Create showtime form */}
          <div className="card p-6">
            <h3 className="font-semibold text-[#e8eaf0] mb-4">Create Showtime</h3>
            <form onSubmit={handleCreateShowtime} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="label">Movie</label>
                <select value={newShowtime.movieId}
                  onChange={(e) => setNewShowtime({ ...newShowtime, movieId: e.target.value })}
                  required className="input text-sm">
                  <option value="">Select movie…</option>
                  {movies.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Screen</label>
                <select value={newShowtime.screenId}
                  onChange={(e) => setNewShowtime({ ...newShowtime, screenId: e.target.value })}
                  required className="input text-sm">
                  <option value="">Select screen…</option>
                  {screens.map((s) => <option key={s.id} value={s.id}>{s.theater?.name} — {s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Start Time</label>
                <input type="datetime-local" required
                  value={newShowtime.startTime}
                  onChange={(e) => setNewShowtime({ ...newShowtime, startTime: e.target.value })}
                  className="input text-sm" />
              </div>
              <div className="sm:col-span-3">
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? "Creating…" : "Create Showtime"}
                </button>
                {formMsg && (
                  <span className={`ml-3 text-sm ${formMsg.startsWith("✓") ? "text-green-400" : "text-red-400"}`}>
                    {formMsg}
                  </span>
                )}
              </div>
            </form>
          </div>

          {/* Showtimes list */}
          <div>
            <SectionHeader title={`Upcoming Showtimes (${showtimes.length})`} />
            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#2a2d3a]">
                    <th className="text-left px-4 py-3 text-xs text-[#8b8fa8] uppercase tracking-wide">Movie</th>
                    <th className="text-left px-4 py-3 text-xs text-[#8b8fa8] uppercase tracking-wide hidden sm:table-cell">Screen</th>
                    <th className="text-left px-4 py-3 text-xs text-[#8b8fa8] uppercase tracking-wide">Time</th>
                    <th className="text-left px-4 py-3 text-xs text-[#8b8fa8] uppercase tracking-wide">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {showtimes.map((s) => (
                    <tr key={s.id} className="border-b border-[#2a2d3a] last:border-0 hover:bg-[#22253a]">
                      <td className="px-4 py-3 text-[#e8eaf0]">{s.movie?.title}</td>
                      <td className="px-4 py-3 text-[#8b8fa8] hidden sm:table-cell">{s.screen?.theater?.name} · {s.screen?.name}</td>
                      <td className="px-4 py-3 text-[#8b8fa8]">
                        {new Date(s.startTime).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => handleDeleteShowtime(s.id)} className="btn-danger btn-sm">Cancel</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {showtimes.length === 0 && <p className="p-6 text-center text-[#8b8fa8]">No upcoming showtimes.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
