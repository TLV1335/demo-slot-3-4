export const BOOKING_TIMEZONE = "Asia/Ho_Chi_Minh";
export const OPEN_HOUR = 7;
export const CLOSE_HOUR = 22;
export const STEP_MINUTES = 30;
export const MIN_DURATION_MINUTES = 30;
export const MAX_DURATION_MINUTES = 240;
export const MAX_ADVANCE_DAYS = 30;

export interface CreateBookingInput {
  roomId: string;
  date: string; // YYYY-MM-DD in Asia/Ho_Chi_Minh
  startTime: string; // HH:mm in Asia/Ho_Chi_Minh
  endTime: string; // HH:mm in Asia/Ho_Chi_Minh
  title: string;
}

export interface ValidatedBooking {
  roomId: string;
  title: string;
  startAtIso: string;
  endAtIso: string;
}

export type ValidationResult =
  | { ok: true; data: ValidatedBooking }
  | { ok: false; code: "VALIDATION_ERROR"; message: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function parseTimeToMinutes(timeStr: string): number | null {
  if (!TIME_RE.test(timeStr)) return null;
  const [hStr, mStr] = timeStr.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Converts a local Asia/Ho_Chi_Minh date (YYYY-MM-DD) + minutes since midnight to a UTC Date.
 */
export function vnDateMinutesToUtc(dateStr: string, totalMinutes: number): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const utcMidnight = Date.UTC(y!, m! - 1, d!, 0, 0, 0, 0);
  return new Date(utcMidnight - VN_OFFSET_MS + totalMinutes * 60 * 1000);
}

/**
 * Returns today's YYYY-MM-DD string in Asia/Ho_Chi_Minh.
 */
export function getTodayVnDate(now = new Date()): string {
  const vnTime = new Date(now.getTime() + VN_OFFSET_MS);
  const y = vnTime.getUTCFullYear();
  const m = String(vnTime.getUTCMonth() + 1).padStart(2, "0");
  const d = String(vnTime.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Generates time slot options (07:00 .. 22:00) in 30-minute steps.
 */
export function getTimeSlots(): string[] {
  const slots: string[] = [];
  for (let mins = OPEN_HOUR * 60; mins <= CLOSE_HOUR * 60; mins += STEP_MINUTES) {
    const h = String(Math.floor(mins / 60)).padStart(2, "0");
    const m = String(mins % 60).padStart(2, "0");
    slots.push(`${h}:${m}`);
  }
  return slots;
}

/**
 * Validates booking input against RoomBook business rules (Asia/Ho_Chi_Minh).
 */
export function validateBookingInput(
  input: Partial<CreateBookingInput>,
  now = new Date(),
): ValidationResult {
  const roomId = typeof input.roomId === "string" ? input.roomId.trim() : "";
  const date = typeof input.date === "string" ? input.date.trim() : "";
  const startTime = typeof input.startTime === "string" ? input.startTime.trim() : "";
  const endTime = typeof input.endTime === "string" ? input.endTime.trim() : "";
  const title = typeof input.title === "string" ? input.title.trim() : "";

  if (!roomId) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Vui lòng chọn phòng học." };
  }
  if (!title) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Vui lòng nhập mục đích đặt phòng." };
  }
  if (!DATE_RE.test(date)) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Ngày đặt phải có định dạng YYYY-MM-DD." };
  }

  // Verify calendar date validity (e.g. reject 2026-02-31)
  const [y, m, d] = date.split("-").map(Number);
  const checkDate = new Date(Date.UTC(y!, m! - 1, d!));
  if (
    checkDate.getUTCFullYear() !== y ||
    checkDate.getUTCMonth() !== m! - 1 ||
    checkDate.getUTCDate() !== d
  ) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Ngày đặt không hợp lệ." };
  }

  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);
  if (startMins === null || endMins === null) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Giờ bắt đầu/kết thúc không hợp lệ." };
  }

  if (startMins % STEP_MINUTES !== 0 || endMins % STEP_MINUTES !== 0) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Thời gian đặt phải theo bước 30 phút (ví dụ 09:00, 09:30).",
    };
  }

  if (startMins < OPEN_HOUR * 60 || endMins > CLOSE_HOUR * 60) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Chỉ hỗ trợ đặt phòng trong khung giờ 07:00 – 22:00.",
    };
  }

  if (startMins >= endMins) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Giờ kết thúc phải sau giờ bắt đầu.",
    };
  }

  const duration = endMins - startMins;
  if (duration < MIN_DURATION_MINUTES || duration > MAX_DURATION_MINUTES) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Thời lượng đặt mỗi lượt phải từ 30 phút đến tối đa 4 giờ.",
    };
  }

  const startUtc = vnDateMinutesToUtc(date, startMins);
  const endUtc = vnDateMinutesToUtc(date, endMins);

  if (startUtc.getTime() < now.getTime()) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Không thể đặt phòng vào thời điểm trong quá khứ.",
    };
  }

  const todayVn = getTodayVnDate(now);
  const maxDateUtc = vnDateMinutesToUtc(todayVn, 0).getTime() + (MAX_ADVANCE_DAYS + 1) * 86_400_000;
  if (startUtc.getTime() >= maxDateUtc) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: `Chỉ được đặt phòng trước tối đa ${MAX_ADVANCE_DAYS} ngày.`,
    };
  }

  return {
    ok: true,
    data: {
      roomId,
      title,
      startAtIso: startUtc.toISOString(),
      endAtIso: endUtc.toISOString(),
    },
  };
}
