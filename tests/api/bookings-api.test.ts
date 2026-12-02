import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { handleCreateBooking } from "../../api/bookings/index";
import { handleCancelBooking } from "../../api/bookings/[id]/cancel";

function createMockRes() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  return { status, json };
}

function getFutureDateStr(): string {
  const d = new Date(Date.now() + 2 * 86_400_000);
  return d.toISOString().slice(0, 10);
}

describe("bookings API handlers", () => {
  it("returns 400 on invalid time range without touching DB insert", async () => {
    const res = createMockRes();
    const insertSpy = vi.fn();
    const fakeSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "u1", email: "sv1@roombook.test" } },
          error: null,
        }),
      },
      from: vi.fn().mockReturnValue({ insert: insertSpy }),
    } as unknown as SupabaseClient;

    await handleCreateBooking(
      {
        headers: { authorization: "Bearer jwt-u1" },
        body: {
          roomId: "a",
          date: getFutureDateStr(),
          startTime: "10:00",
          endTime: "09:00",
          title: "Invalid range",
        },
      },
      res,
      fakeSupabase,
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(insertSpy).not.toHaveBeenCalled();
  });

  it("maps Postgres 23P01 exclusion violation to 409 Conflict", async () => {
    const res = createMockRes();
    const fakeSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "u1", email: "sv1@roombook.test" } },
          error: null,
        }),
      },
      from: vi.fn((table: string) => {
        if (table === "rooms") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: "a" }, error: null }),
              }),
            }),
          };
        }
        return {
          insert: () => ({
            select: () => ({
              single: async () => ({ data: null, error: { code: "23P01", message: "overlap" } }),
            }),
          }),
        };
      }),
    } as unknown as SupabaseClient;

    await handleCreateBooking(
      {
        headers: { authorization: "Bearer jwt-u1" },
        body: {
          roomId: "a",
          date: getFutureDateStr(),
          startTime: "09:00",
          endTime: "10:00",
          title: "Overlap test",
        },
      },
      res,
      fakeSupabase,
    );

    expect(res.status).toHaveBeenCalledWith(409);
  });

  it("returns 403 Forbidden when another user attempts to cancel a booking", async () => {
    const res = createMockRes();
    const updateSpy = vi.fn();
    const fakeSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "u2", email: "sv2@roombook.test" } },
          error: null,
        }),
      },
      from: vi.fn().mockReturnValue({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: "b1", user_id: "u1", status: "confirmed" },
              error: null,
            }),
          }),
        }),
        update: updateSpy,
      }),
    } as unknown as SupabaseClient;

    await handleCancelBooking(
      { headers: { authorization: "Bearer jwt-u2" }, query: { id: "b1" } },
      res,
      fakeSupabase,
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("allows owner to soft-cancel booking and returns 200", async () => {
    const res = createMockRes();
    const fakeSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "u1", email: "sv1@roombook.test" } },
          error: null,
        }),
      },
      from: vi.fn().mockReturnValue({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: "b1", user_id: "u1", status: "confirmed" },
              error: null,
            }),
          }),
        }),
        update: () => ({
          eq: () => ({
            eq: () => ({
              select: () => ({
                single: async () => ({
                  data: { id: "b1", user_id: "u1", status: "cancelled" },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    await handleCancelBooking(
      { headers: { authorization: "Bearer jwt-u1" }, query: { id: "b1" } },
      res,
      fakeSupabase,
    );

    expect(res.status).toHaveBeenCalledWith(200);
  });
});
