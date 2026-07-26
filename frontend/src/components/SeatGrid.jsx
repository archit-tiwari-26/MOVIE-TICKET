/**
 * SeatGrid — interactive seat map for a showtime.
 *
 * Props:
 *   seats     — array from GET /showtimes/:id/seats
 *   selected  — Set<seatId> of user-selected (locked) seats
 *   locking   — Set<seatId> of seats currently being locked (API in-flight)
 *   onToggle  — called with the full seat object when user clicks
 *   maxSelect — max seats user can select (default 8)
 */
export default function SeatGrid({
  seats = [],
  selected,
  locking = new Set(),
  onToggle,
  maxSelect = 8,
}) {
  // Group seats by row
  const rows = seats.reduce((acc, seat) => {
    const r = seat.row || "?";
    if (!acc[r]) acc[r] = [];
    acc[r].push(seat);
    return acc;
  }, {});

  const getClass = (seat) => {
    if (locking.has(seat.id))          return "seat seat-locking";
    if (selected.has(seat.id))         return "seat seat-selected";
    if (seat.status === "BOOKED")      return "seat seat-booked";
    if (seat.status === "PENDING")     return "seat seat-pending";
    if (seat.status === "LOCKED")      return "seat seat-locked";
    return "seat seat-available";
  };

  const isDisabled = (seat) => {
    if (locking.has(seat.id))          return true; // mid-request
    if (selected.has(seat.id))         return false; // can de-select
    if (!seat.isAvailable)             return true;  // taken
    if (selected.size >= maxSelect)    return true;  // limit reached
    return false;
  };

  const handleClick = (seat) => {
    if (isDisabled(seat)) return;
    onToggle(seat);
  };

  const sortedRows = Object.keys(rows).sort();

  return (
    <div style={{ userSelect: "none" }}>
      {/* Screen indicator */}
      <div style={{ textAlign: "center", marginBottom: "1.5rem" }}>
        <div style={{
          width: "60%",
          maxWidth: "20rem",
          height: "3px",
          background: "linear-gradient(90deg, transparent, rgba(99,102,241,0.7), transparent)",
          margin: "0 auto",
          borderRadius: "2px",
        }} />
        <p style={{ fontSize: "0.6875rem", color: "#8b8fa8", textTransform: "uppercase",
          letterSpacing: "0.15em", marginTop: "0.5rem" }}>
          Screen
        </p>
      </div>

      {/* Rows */}
      <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem",
        overflowX: "auto", paddingBottom: "0.5rem" }}>
        {sortedRows.map((row) => (
          <div key={row} style={{ display: "flex", alignItems: "center",
            gap: "0.5rem", width: "fit-content", margin: "0 auto" }}>
            {/* Row label */}
            <span style={{ width: "1.25rem", fontSize: "0.7rem", color: "#8b8fa8",
              textAlign: "right", flexShrink: 0 }}>
              {row}
            </span>

            {/* Seats */}
            <div style={{ display: "flex", gap: "0.25rem" }}>
              {rows[row].map((seat) => (
                <button
                  key={seat.id}
                  className={getClass(seat)}
                  onClick={() => handleClick(seat)}
                  disabled={isDisabled(seat)}
                  title={`${seat.seatNumber} · ${seat.seatType} · ₹${seat.price} · ${
                    locking.has(seat.id) ? "Reserving…" : seat.status
                  }`}
                  aria-label={`Seat ${seat.seatNumber} ${seat.status}`}
                  style={locking.has(seat.id) ? { opacity: 0.6, cursor: "wait" } : {}}
                >
                  {locking.has(seat.id) ? (
                    /* Tiny spinner while locking */
                    <span style={{
                      display: "inline-block",
                      width: "10px",
                      height: "10px",
                      border: "1.5px solid rgba(255,255,255,0.3)",
                      borderTop: "1.5px solid #fff",
                      borderRadius: "50%",
                      animation: "spin 0.6s linear infinite",
                    }} />
                  ) : (
                    seat.seatNumber.replace(seat.row || "", "")
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: "1rem",
        paddingTop: "1.25rem",
        borderTop: "1px solid #2a2d3a",
        marginTop: "1.25rem",
      }}>
        {[
          { cls: "seat seat-available", label: "Available" },
          { cls: "seat seat-selected",  label: "Selected"  },
          { cls: "seat seat-booked",    label: "Booked"    },
          { cls: "seat seat-locked",    label: "Locked"    },
          { cls: "seat seat-pending",   label: "Pending"   },
        ].map(({ cls, label }) => (
          <div key={label} style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
            <span className={cls} style={{
              width: "1.125rem", height: "1.125rem", fontSize: 0, pointerEvents: "none",
            }} />
            <span style={{ fontSize: "0.75rem", color: "#8b8fa8" }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
