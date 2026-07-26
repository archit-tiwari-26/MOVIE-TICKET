/**
 * BookingPage.jsx — Seat selection + booking confirmation.
 *
 * BOOKING FLOW (all logic in useBooking hook):
 *  1. Page loads   → loadSeats() → GET /showtimes/:id/seats (live availability)
 *  2. Click seat   → toggleSeat(seat):
 *       selecting  → POST /seats/lock → 409 = "Seat held" error
 *       deselecting→ POST /seats/release
 *  3. Confirm      → confirmBooking() → POST /bookings
 *       success    → show confirmation screen
 *       409        → release all locks, reload seats, show error
 *  4. Leave page   → cleanup effect releases all selected locks
 *
 * ERRORS DISPLAYED:
 *  - "Seat currently held by another user"   (409 from lock)
 *  - "Seat already booked"                   (409 from booking)
 *  - "Session expired"                        (401 — redirected by api.js)
 *  - Network error
 *  - General failures
 */

import { useParams, useNavigate, Link } from "react-router-dom";
import { useBooking }    from "../hooks/useBooking";
import { useToast }      from "../context/ToastContext";
import SeatGrid          from "../components/SeatGrid";
import Loader            from "../components/Loader";

/* ── Error banner ─────────────────────────────────────────────────────────────── */
function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div style={{
      display: "flex",
      alignItems: "flex-start",
      gap: "0.75rem",
      padding: "0.875rem 1rem",
      background: "rgba(239,68,68,0.08)",
      border: "1px solid rgba(239,68,68,0.35)",
      borderRadius: "0.5rem",
      marginBottom: "1.25rem",
    }}>
      <span style={{ color: "#f87171", fontSize: "0.8125rem", flex: 1 }}>{message}</span>
      {onDismiss && (
        <button onClick={onDismiss}
          style={{ background: "none", border: "none", cursor: "pointer",
            color: "#8b8fa8", fontSize: "0.75rem", flexShrink: 0 }}>✕</button>
      )}
    </div>
  );
}

/* ── Confirmation screen ──────────────────────────────────────────────────────── */
function ConfirmationScreen({ data, onNavigate }) {
  return (
    <div className="page-container" style={{ maxWidth: "32rem", margin: "0 auto", padding: "4rem 1rem" }}>
      <div className="card" style={{ padding: "2.5rem", textAlign: "center" }}>
        {/* Check mark */}
        <div style={{
          width: "4rem", height: "4rem",
          background: "rgba(34,197,94,0.12)",
          borderRadius: "50%",
          display: "flex", alignItems: "center", justifyContent: "center",
          margin: "0 auto 1.25rem",
          fontSize: "1.5rem",
        }}>✓</div>

        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, color: "#e8eaf0", marginBottom: "0.5rem" }}>
          Booking Confirmed!
        </h1>
        <p style={{ fontSize: "0.875rem", color: "#8b8fa8", marginBottom: "1.5rem" }}>
          Your seats are reserved. Booking status: <strong style={{ color: "#4ade80" }}>{data.status || "CONFIRMED"}</strong>
        </p>

        {/* Details */}
        <div className="card" style={{ padding: "1rem", textAlign: "left", marginBottom: "1.5rem" }}>
          <DetailRow label="Movie"    value={data.showtime?.movie?.title} />
          <DetailRow label="Theater"  value={`${data.showtime?.screen?.theater?.name} · ${data.showtime?.screen?.theater?.city}`} />
          <DetailRow label="Screen"   value={data.showtime?.screen?.name} />
          <DetailRow label="Time"
            value={new Date(data.showtime?.startTime).toLocaleString("en-IN",
              { dateStyle: "medium", timeStyle: "short" })} />
          <DetailRow label="Seats"
            value={data.seats?.map((s) => s.seatNumber).join(", ")} />
          <DetailRow label="Total"
            value={`₹${data.totalPrice}`}
            valueStyle={{ color: "#4ade80", fontWeight: 700 }} />
        </div>

        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button onClick={() => onNavigate("/my-bookings")} className="btn-primary"
            style={{ flex: 1 }}>My Bookings</button>
          <button onClick={() => onNavigate("/")} className="btn-secondary"
            style={{ flex: 1 }}>Home</button>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value, valueStyle = {} }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start",
      gap: "1rem", padding: "0.5rem 0", borderBottom: "1px solid #2a2d3a" }}>
      <span style={{ fontSize: "0.8125rem", color: "#8b8fa8", whiteSpace: "nowrap" }}>{label}</span>
      <span style={{ fontSize: "0.8125rem", color: "#e8eaf0", textAlign: "right", ...valueStyle }}>
        {value || "—"}
      </span>
    </div>
  );
}

/* ── Summary panel ────────────────────────────────────────────────────────────── */
function OrderSummary({ selectedSeats, totalPrice, onConfirm, booking, seatCount }) {
  return (
    <div className="card" style={{ padding: "1.25rem" }}>
      <h2 style={{ fontWeight: 600, color: "#e8eaf0", marginBottom: "1rem", fontSize: "0.9375rem" }}>
        Order Summary
      </h2>

      {selectedSeats.length === 0 ? (
        <p style={{ fontSize: "0.8125rem", color: "#8b8fa8" }}>
          Click an available seat to select it.
        </p>
      ) : (
        <>
          {selectedSeats.map((s) => (
            <div key={s.id} style={{ display: "flex", justifyContent: "space-between",
              marginBottom: "0.5rem", fontSize: "0.8125rem" }}>
              <span style={{ color: "#e8eaf0" }}>
                {s.seatNumber}
                <span style={{ color: "#8b8fa8", marginLeft: "0.375rem" }}>({s.seatType})</span>
              </span>
              <span style={{ color: "#e8eaf0" }}>₹{s.price}</span>
            </div>
          ))}
          <div style={{ borderTop: "1px solid #2a2d3a", paddingTop: "0.75rem",
            marginTop: "0.5rem", display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 600, color: "#e8eaf0" }}>Total</span>
            <span style={{ fontWeight: 700, fontSize: "1.125rem", color: "#818cf8" }}>
              ₹{totalPrice}
            </span>
          </div>
        </>
      )}

      <button
        onClick={onConfirm}
        disabled={seatCount === 0 || booking}
        className="btn-primary"
        style={{ width: "100%", marginTop: "1rem" }}
      >
        {booking
          ? "Confirming…"
          : seatCount === 0
            ? "Select seats to continue"
            : `Confirm Booking (${seatCount} seat${seatCount !== 1 ? "s" : ""})`}
      </button>
    </div>
  );
}

/* ── Availability summary cards ───────────────────────────────────────────────── */
function AvailabilitySummary({ summary }) {
  if (!summary) return null;
  const items = [
    { label: "Available", value: summary.available, color: "#4ade80" },
    { label: "Booked",    value: summary.booked,    color: "#f87171" },
    { label: "Locked",    value: summary.locked,    color: "#fbbf24" },
    { label: "Total",     value: summary.total,     color: "#e8eaf0" },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.75rem",
      marginBottom: "1.5rem" }}>
      {items.map(({ label, value, color }) => (
        <div key={label} className="card" style={{ padding: "0.75rem", textAlign: "center" }}>
          <p style={{ fontSize: "1.375rem", fontWeight: 700, color, margin: 0 }}>{value}</p>
          <p style={{ fontSize: "0.6875rem", color: "#8b8fa8", margin: "0.125rem 0 0" }}>{label}</p>
        </div>
      ))}
    </div>
  );
}

/* ── Pricing guide ────────────────────────────────────────────────────────────── */
function PricingGuide({ seats }) {
  const types = [...new Set(seats.map((s) => s.seatType))];
  if (types.length === 0) return null;
  return (
    <div className="card" style={{ padding: "1rem", marginTop: "0.75rem" }}>
      <p style={{ fontSize: "0.7rem", color: "#8b8fa8", textTransform: "uppercase",
        letterSpacing: "0.05em", marginBottom: "0.75rem" }}>Pricing</p>
      {types.map((type) => {
        const sample = seats.find((s) => s.seatType === type);
        return sample ? (
          <div key={type} style={{ display: "flex", justifyContent: "space-between",
            fontSize: "0.8125rem", marginBottom: "0.375rem" }}>
            <span style={{ color: "#8b8fa8" }}>{type}</span>
            <span style={{ color: "#e8eaf0", fontWeight: 500 }}>₹{sample.price}</span>
          </div>
        ) : null;
      })}
    </div>
  );
}

/* ── Main page component ──────────────────────────────────────────────────────── */
export default function BookingPage() {
  const { showtimeId } = useParams();
  const navigate       = useNavigate();
  const { showToast }  = useToast();

  const {
    // Seat map
    seats, showtime, summary,
    seatsLoading, seatError, setSeatError,
    loadSeats,
    // Selection
    selected, locking, toggleSeat,
    selectedSeats, totalPrice,
    // Booking
    booking, bookingError, setBookingError,
    confirmBooking, confirmation,
  } = useBooking(showtimeId);

  // Show seat errors as toasts so they don't block the UI
  // (inline banner below the map for persistent errors, toast for transient ones)
  const handleConfirm = async () => {
    await confirmBooking();
  };

  // Show confirmation screen
  if (confirmation) {
    return <ConfirmationScreen data={confirmation} onNavigate={navigate} />;
  }

  return (
    <div className="page-container" style={{ paddingTop: "2.5rem", paddingBottom: "3rem" }}>
      {/* Back */}
      <Link to={showtime ? `/movies/${showtime.movie?.id}` : "/movies"}
        style={{ fontSize: "0.875rem", color: "#8b8fa8", display: "inline-flex",
          alignItems: "center", gap: "0.25rem", marginBottom: "1.5rem" }}>
        ← Back to Movie
      </Link>

      {/* Showtime header */}
      {showtime && (
        <div style={{ marginBottom: "2rem" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, color: "#e8eaf0", marginBottom: "0.25rem" }}>
            {showtime.movie?.title}
          </h1>
          <p style={{ fontSize: "0.875rem", color: "#8b8fa8" }}>
            {new Date(showtime.startTime).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
            {" · "}{showtime.screen?.name}
            {" · "}{showtime.screen?.theater?.name}, {showtime.screen?.theater?.city}
          </p>
        </div>
      )}

      {/* Availability summary */}
      <AvailabilitySummary summary={summary} />

      {seatsLoading ? (
        <Loader text="Loading seat availability…" />
      ) : seatError && seats.length === 0 ? (
        /* Fatal seat load error */
        <div className="card" style={{ padding: "3rem", textAlign: "center" }}>
          <p style={{ color: "#f87171", marginBottom: "1rem" }}>{seatError}</p>
          <button onClick={loadSeats} className="btn-primary">Retry</button>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "1.5rem" }}>
          {/* Desktop: side by side */}
          <style>{`@media(min-width:1024px){.booking-grid{grid-template-columns:1fr 18rem!important}}`}</style>
          <div className="booking-grid" style={{ display: "grid", gridTemplateColumns: "1fr", gap: "1.5rem" }}>

            {/* Seat map panel */}
            <div className="card" style={{ padding: "1.5rem" }}>
              {/* Seat-level error (non-fatal) */}
              <ErrorBanner
                message={seatError}
                onDismiss={() => setSeatError("")}
              />

              <SeatGrid
                seats={seats}
                selected={selected}
                locking={locking}
                onToggle={toggleSeat}
              />

              <div style={{ marginTop: "1rem" }}>
                <button onClick={loadSeats} className="btn-ghost btn-sm"
                  style={{ fontSize: "0.75rem" }}>
                  ↻ Refresh Availability
                </button>
              </div>
            </div>

            {/* Right panel */}
            <div>
              {/* Booking error (409 / generic failure) */}
              <ErrorBanner
                message={bookingError}
                onDismiss={() => setBookingError("")}
              />

              <OrderSummary
                selectedSeats={selectedSeats}
                totalPrice={totalPrice}
                seatCount={selected.size}
                onConfirm={handleConfirm}
                booking={booking}
              />

              <PricingGuide seats={seats} />

              {/* Lock TTL reminder */}
              {selected.size > 0 && (
                <div style={{
                  marginTop: "0.75rem",
                  padding: "0.75rem",
                  background: "rgba(245,158,11,0.08)",
                  border: "1px solid rgba(245,158,11,0.25)",
                  borderRadius: "0.5rem",
                }}>
                  <p style={{ fontSize: "0.75rem", color: "#fbbf24", margin: 0 }}>
                    ⏳ Seats are reserved for 5 minutes. Complete your booking before the timer expires.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
