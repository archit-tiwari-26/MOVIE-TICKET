import { useState, useEffect } from "react";
import { bookingService } from "../services/booking.service";
import Loader from "../components/Loader";

const STATUS_BADGE = {
  PENDING:   "badge-yellow",
  CONFIRMED: "badge-green",
  CANCELLED: "badge-gray",
};

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState("");
  const [cancelling, setCancelling] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await bookingService.getMyBookings({ limit: 50 });
      // bookingService returns r.data (axios), so res = { success, message, data: Booking[] }
      setBookings(Array.isArray(res.data) ? res.data : []);
    } catch {
      setError("Failed to load bookings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCancel = async (id) => {
    if (!confirm("Cancel this booking?")) return;
    setCancelling(id);
    try {
      await bookingService.cancel(id);
      setBookings((prev) => prev.map((b) => b.id === id ? { ...b, status: "CANCELLED" } : b));
    } catch (err) {
      alert(err.response?.data?.message || "Could not cancel booking.");
    } finally {
      setCancelling(null);
    }
  };

  if (loading) return <Loader text="Loading bookings…" />;

  return (
    <div className="page-container py-10 max-w-3xl mx-auto">
      <h1 className="section-title mb-8">My Bookings</h1>

      {error && (
        <div className="p-3 mb-6 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">{error}</div>
      )}

      {bookings.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="text-4xl mb-4">🎟</p>
          <p className="text-[#e8eaf0] font-medium mb-1">No bookings yet</p>
          <p className="text-sm text-[#8b8fa8]">Book a ticket to see it here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div key={b.id} className="card p-5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                {/* Movie info */}
                <div className="flex gap-4">
                  {b.showtime?.movie?.posterUrl && (
                    <img src={b.showtime.movie.posterUrl} alt=""
                      className="w-12 h-16 object-cover rounded shrink-0" />
                  )}
                  <div>
                    <p className="font-semibold text-[#e8eaf0]">{b.showtime?.movie?.title}</p>
                    <p className="text-xs text-[#8b8fa8] mt-0.5">
                      {new Date(b.showtime?.startTime).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                    <p className="text-xs text-[#8b8fa8]">
                      {b.showtime?.screen?.theater?.name} · {b.showtime?.screen?.theater?.city}
                    </p>
                    <p className="text-xs text-[#8b8fa8] mt-1">
                      Seat: <span className="text-[#e8eaf0]">{b.seat?.seatNumber}</span>
                      {" · "}<span className="text-[#e8eaf0]">{b.seat?.seatType}</span>
                      {" · "}₹{b.totalPrice}
                    </p>
                  </div>
                </div>

                {/* Status + actions */}
                <div className="flex flex-col items-end gap-2">
                  <span className={STATUS_BADGE[b.status] || "badge-gray"}>{b.status}</span>
                  {b.status !== "CANCELLED" && new Date(b.showtime?.startTime) > new Date() && (
                    <button
                      onClick={() => handleCancel(b.id)}
                      disabled={cancelling === b.id}
                      className="btn-danger btn-sm"
                    >
                      {cancelling === b.id ? "Cancelling…" : "Cancel"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
