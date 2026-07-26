/**
 * useBooking.js — Manages the complete booking flow.
 *
 * FLOW
 * ────
 *  1. User lands on /book/:showtimeId
 *  2. loadSeats()     → GET /showtimes/:id/seats   (live availability)
 *  3. toggleSeat(seat)
 *       selecting:    → POST /seats/lock  (Redis NX lock, TTL 300s)
 *                     → 409 "Seat currently held" → toast error, no state change
 *       de-selecting: → POST /seats/release
 *                     → seat removed from selected set
 *  4. confirmBooking() → POST /bookings { showtimeId, seatIds[] }
 *                     → 201 → show confirmation
 *                     → 409 "Seat already booked" → release all locks + toast
 *  5. cleanup on unmount → POST /seats/release all selected
 *
 * STATE EXPOSED
 * ─────────────
 *  seats[]        — enriched seat objects from API (status: AVAILABLE/BOOKED/LOCKED…)
 *  selected       — Set<seatId> of seats the user has selected (and locked)
 *  locking        — Set<seatId> of seats currently being locked (shows spinner)
 *  showtime       — showtime metadata
 *  summary        — availability counts
 *  seatsLoading   — initial seat map loading
 *  seatError      — general seat load / lock error message
 *  booking        — true while POST /bookings is in-flight
 *  confirmation   — the booking result object (truthy after success)
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { movieService }               from "../services/movie.service";
import { seatService, bookingService } from "../services/booking.service";
import { parseError, isSeatConflict }  from "../utils/errorParser";

export function useBooking(showtimeId) {
  // ── Seat map state ─────────────────────────────────────────────────────────
  const [seats, setSeats]           = useState([]);
  const [showtime, setShowtime]     = useState(null);
  const [summary, setSummary]       = useState(null);
  const [seatsLoading, setSeatsLoading] = useState(true);
  const [seatError, setSeatError]   = useState("");

  // ── Selection state ────────────────────────────────────────────────────────
  const [selected, setSelected]     = useState(new Set()); // locked seatIds
  const [locking, setLocking]       = useState(new Set()); // seatIds being locked right now

  // ── Booking state ──────────────────────────────────────────────────────────
  const [booking, setBooking]       = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [bookingError, setBookingError] = useState("");

  // Keep a ref to selected so the cleanup effect always sees the latest set
  const selectedRef = useRef(selected);
  useEffect(() => { selectedRef.current = selected; }, [selected]);

  // ── Load seat availability ─────────────────────────────────────────────────
  const loadSeats = useCallback(async () => {
    if (!showtimeId) return;
    setSeatsLoading(true);
    setSeatError("");
    try {
      const res = await movieService.getShowtimeSeats(showtimeId);
      const d   = res;
      setSeats(d?.seats     || []);
      setShowtime(d?.showtime || null);
      setSummary(d?.summary   || null);
    } catch (err) {
      setSeatError(parseError(err, "Failed to load seat availability."));
    } finally {
      setSeatsLoading(false);
    }
  }, [showtimeId]);

  useEffect(() => { loadSeats(); }, [loadSeats]);

  // ── Cleanup: release all selected seats when user leaves the page ──────────
  useEffect(() => {
    return () => {
      const ids = [...selectedRef.current];
      if (ids.length > 0) {
        // Fire-and-forget — we're unmounting
        seatService.release(showtimeId, ids).catch(() => {});
      }
    };
  }, [showtimeId]);

  // ── Toggle seat selection ──────────────────────────────────────────────────
  /**
   * Called when user clicks a seat button.
   *
   * Selecting a seat:
   *   → POST /seats/lock { showtimeId, seatIds: [id] }
   *   → 200 : add to selected, update local seat status to LOCKED
   *   → 409 : toast "Seat held by another user" — no state change
   *   → other error: toast generic error
   *
   * De-selecting a seat:
   *   → POST /seats/release { showtimeId, seatIds: [id] }
   *   → always: remove from selected (even if release fails — lock will expire)
   */
  const toggleSeat = useCallback(async (seat) => {
    if (!seat.isAvailable && !selected.has(seat.id)) return; // not clickable
    if (locking.has(seat.id)) return; // already processing

    const isDeselecting = selected.has(seat.id);

    // Mark seat as "processing"
    setLocking((prev) => new Set([...prev, seat.id]));

    if (isDeselecting) {
      // ── De-select: release the lock ────────────────────────────────────────
      try {
        await seatService.release(showtimeId, [seat.id]);
      } catch {
        // Non-critical — lock will expire via TTL; proceed with UI cleanup
      }
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(seat.id);
        return next;
      });
    } else {
      // ── Select: acquire lock ───────────────────────────────────────────────
      try {
        await seatService.lock(showtimeId, [seat.id]);
        setSelected((prev) => new Set([...prev, seat.id]));
      } catch (err) {
        if (isSeatConflict(err)) {
          setSeatError("This seat is currently held by another user. Please choose a different seat.");
        } else {
          setSeatError(parseError(err, "Could not reserve this seat. Please try again."));
        }
        // Refresh availability to show current state
        await loadSeats();
      }
    }

    setLocking((prev) => {
      const next = new Set(prev);
      next.delete(seat.id);
      return next;
    });
  }, [showtimeId, selected, locking, loadSeats]);

  // ── Confirm booking ────────────────────────────────────────────────────────
  /**
   * POSTs the booking request.
   *
   *  Success → setConfirmation(data)
   *  409     → release all locks, reload availability, show error
   *  Other   → release all locks, show error
   */
  const confirmBooking = useCallback(async () => {
    if (selected.size === 0) {
      setBookingError("Please select at least one seat.");
      return;
    }

    setBooking(true);
    setBookingError("");

    const seatIds = [...selected];

    try {
      const res = await bookingService.create({ showtimeId, seatIds });
      // Success — Redis locks are released server-side after commit
      setSelected(new Set());
      setConfirmation(res.data);
    } catch (err) {
      // Release all locks on any failure — seats are freed for others
      await seatService.release(showtimeId, seatIds).catch(() => {});
      setSelected(new Set());

      if (isSeatConflict(err)) {
        setBookingError(
          "One or more seats were just booked by someone else. " +
          "Please go back and choose different seats."
        );
      } else {
        setBookingError(parseError(err, "Booking failed. Please try again."));
      }

      // Reload so the seat map reflects the true state
      await loadSeats();
    } finally {
      setBooking(false);
    }
  }, [showtimeId, selected, loadSeats]);

  // ── Derived values ─────────────────────────────────────────────────────────
  const selectedSeats = seats.filter((s) => selected.has(s.id));
  const totalPrice    = selectedSeats.reduce((sum, s) => sum + (s.price || 0), 0);

  return {
    // Seat map
    seats,
    showtime,
    summary,
    seatsLoading,
    seatError,
    setSeatError,
    loadSeats,
    // Selection
    selected,
    locking,
    toggleSeat,
    selectedSeats,
    totalPrice,
    // Booking
    booking,
    bookingError,
    setBookingError,
    confirmBooking,
    confirmation,
  };
}
