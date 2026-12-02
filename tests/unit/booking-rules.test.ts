import { describe, expect, it } from "vitest";
import { getTimeSlots, getTodayVnDate, validateBookingInput } from "../../shared/booking-rules";

const FIXED_NOW = new Date("2026-12-02T01:00:00.000Z"); // 08:00 Asia/Ho_Chi_Minh on 2026-12-02

describe("booking-rules", () => {
  it("accepts a valid 1-hour booking in Asia/Ho_Chi_Minh", () => {
    const res = validateBookingInput(
      {
        roomId: "a",
        date: "2026-12-02",
        startTime: "09:00",
        endTime: "10:00",
        title: "Học nhóm React",
      },
      FIXED_NOW,
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.startAtIso).toBe("2026-12-02T02:00:00.000Z");
      expect(res.data.endAtIso).toBe("2026-12-02T03:00:00.000Z");
    }
  });

  it("rejects start >= end, missing title, and non-30-min steps", () => {
    expect(
      validateBookingInput(
        { roomId: "a", date: "2026-12-02", startTime: "10:00", endTime: "09:00", title: "Test" },
        FIXED_NOW,
      ).ok,
    ).toBe(false);

    expect(
      validateBookingInput(
        { roomId: "a", date: "2026-12-02", startTime: "09:00", endTime: "10:00", title: "   " },
        FIXED_NOW,
      ).ok,
    ).toBe(false);

    expect(
      validateBookingInput(
        { roomId: "a", date: "2026-12-02", startTime: "09:15", endTime: "10:15", title: "Test" },
        FIXED_NOW,
      ).ok,
    ).toBe(false);
  });

  it("rejects out-of-hours (<07:00 or >22:00), >4h duration, past times, and >30 days ahead", () => {
    expect(
      validateBookingInput(
        { roomId: "a", date: "2026-12-03", startTime: "06:30", endTime: "07:30", title: "Sớm" },
        FIXED_NOW,
      ).ok,
    ).toBe(false);

    expect(
      validateBookingInput(
        { roomId: "a", date: "2026-12-03", startTime: "18:00", endTime: "22:30", title: "Muộn" },
        FIXED_NOW,
      ).ok,
    ).toBe(false);

    expect(
      validateBookingInput(
        { roomId: "a", date: "2026-12-03", startTime: "09:00", endTime: "13:30", title: "Quá 4h" },
        FIXED_NOW,
      ).ok,
    ).toBe(false);

    expect(
      validateBookingInput(
        { roomId: "a", date: "2026-12-02", startTime: "07:30", endTime: "08:00", title: "Quá khứ" },
        FIXED_NOW,
      ).ok,
    ).toBe(false);

    expect(
      validateBookingInput(
        { roomId: "a", date: "2027-01-15", startTime: "09:00", endTime: "10:00", title: "Quá xa" },
        FIXED_NOW,
      ).ok,
    ).toBe(false);
  });

  it("computes VN today date and 30-minute time slots", () => {
    expect(getTodayVnDate(FIXED_NOW)).toBe("2026-12-02");
    const slots = getTimeSlots();
    expect(slots[0]).toBe("07:00");
    expect(slots[slots.length - 1]).toBe("22:00");
  });
});
