const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Formats an ISO timestamp into HH:mm in Asia/Ho_Chi_Minh (+07:00).
 */
export function formatVnTime(isoString: string): string {
  const date = new Date(isoString);
  const vn = new Date(date.getTime() + VN_OFFSET_MS);
  const h = String(vn.getUTCHours()).padStart(2, "0");
  const m = String(vn.getUTCMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

/**
 * Formats an ISO timestamp into DD/MM/YYYY in Asia/Ho_Chi_Minh (+07:00).
 */
export function formatVnDate(isoString: string): string {
  const date = new Date(isoString);
  const vn = new Date(date.getTime() + VN_OFFSET_MS);
  const d = String(vn.getUTCDate()).padStart(2, "0");
  const m = String(vn.getUTCMonth() + 1).padStart(2, "0");
  const y = vn.getUTCFullYear();
  return `${d}/${m}/${y}`;
}

/**
 * Checks whether a booking [start_at, end_at) overlaps a given VN hour [hour, hour + 1).
 */
export function bookingOverlapsVnHour(
  startIso: string,
  endIso: string,
  dateStr: string,
  hour: number,
): boolean {
  const [y, m, d] = dateStr.split("-").map(Number);
  const slotStart = Date.UTC(y!, m! - 1, d!, 0, 0, 0, 0) - VN_OFFSET_MS + hour * 3_600_000;
  const slotEnd = slotStart + 3_600_000;
  const bStart = new Date(startIso).getTime();
  const bEnd = new Date(endIso).getTime();
  return bStart < slotEnd && bEnd > slotStart;
}
