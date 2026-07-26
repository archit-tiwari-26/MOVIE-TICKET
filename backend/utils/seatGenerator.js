// ─── Seat Generator ────────────────────────────────────────────────────────────
// Generates seat rows/columns for a screen based on totalSeats.
//
// Layout:
//   - Rows named A, B, C, ... (up to 26 rows)
//   - 6 seats per row by default
//   - First 40% of rows → REGULAR  (₹180)
//   - Middle 30% of rows → PREMIUM (₹250)
//   - Last 30% of rows  → VIP      (₹350)
//
// Example: totalSeats = 30 → 5 rows × 6 cols
//   Rows A, B → REGULAR
//   Row  C    → PREMIUM
//   Rows D, E → VIP

const SEATS_PER_ROW = 6;

const SEAT_TIERS = [
  { ratio: 0.4, type: "REGULAR", price: 180 },
  { ratio: 0.3, type: "PREMIUM", price: 250 },
  { ratio: 0.3, type: "VIP",     price: 350 },
];

/**
 * Generate an array of seat objects ready for Prisma createMany.
 *
 * @param {string} screenId
 * @param {number} totalSeats
 * @returns {Array<{ screenId, seatNumber, row, seatType, price }>}
 */
function generateSeatsForScreen(screenId, totalSeats) {
  const numRows = Math.ceil(totalSeats / SEATS_PER_ROW);

  // Pre-compute which seatType each row gets
  const rowTypes = buildRowTypes(numRows);

  const seats = [];
  let seatCount = 0;

  for (let r = 0; r < numRows; r++) {
    const row   = String.fromCharCode(65 + r); // A, B, C …
    const { type, price } = rowTypes[r];

    for (let col = 1; col <= SEATS_PER_ROW; col++) {
      if (seatCount >= totalSeats) break;

      seats.push({
        screenId,
        seatNumber: `${row}${col}`,
        row,
        seatType: type,
        price,
      });
      seatCount++;
    }
  }

  return seats;
}

/**
 * Build an array of { type, price } for each row index.
 */
function buildRowTypes(numRows) {
  const rowTypes = [];
  let assigned   = 0;

  for (let t = 0; t < SEAT_TIERS.length; t++) {
    const tier = SEAT_TIERS[t];

    // Last tier gets all remaining rows to avoid rounding gaps
    const count =
      t === SEAT_TIERS.length - 1
        ? numRows - assigned
        : Math.round(numRows * tier.ratio);

    for (let i = 0; i < count; i++) {
      rowTypes.push({ type: tier.type, price: tier.price });
    }
    assigned += count;
  }

  return rowTypes;
}

module.exports = { generateSeatsForScreen };
