import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { handleCreateBooking } from "../../api/bookings/index";

function createMockRes() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  return { status, json };
}

describe("Concurrency protection (Promise.all)", () => {
  it("allows only 1 confirmed booking and returns 409 for the concurrent second request", async () => {
    let activeCount = 0;

    const fakeSupabase = {
      auth: {
        getUser: vi.fn().mockImplementation(async (token: string) => ({
          data: {
            user: {
              id: token === "jwt-1" ? "u1" : "u2",
              email: token === "jwt-1" ? "sv1@roombook.test" : "sv2@roombook.test",
            },
          },
          error: null,
        })),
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
              single: async () => {
                if (activeCount === 0) {
                  activeCount += 1;
                  return {
                    data: { id: "b1", room_id: "a", status: "confirmed" },
                    error: null,
                  };
                }
                return {
                  data: null,
                  error: { code: "23P01", message: "conflicting key value violates exclusion constraint" },
                };
              },
            }),
          }),
        };
      }),
    } as unknown as SupabaseClient;

    const futureDate = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const res1 = createMockRes();
    const res2 = createMockRes();

    await Promise.all([
      handleCreateBooking(
        {
          headers: { authorization: "Bearer jwt-1" },
          body: { roomId: "a", date: futureDate, startTime: "09:00", endTime: "10:00", title: "Nhóm 1" },
        },
        res1,
        fakeSupabase,
      ),
      handleCreateBooking(
        {
          headers: { authorization: "Bearer jwt-2" },
          body: { roomId: "a", date: futureDate, startTime: "09:00", endTime: "10:00", title: "Nhóm 2" },
        },
        res2,
        fakeSupabase,
      ),
    ]);

    const statuses = [res1.status.mock.calls[0]?.[0], res2.status.mock.calls[0]?.[0]].sort();
    expect(statuses).toEqual([201, 409]);
    expect(activeCount).toBe(1);
  });
});
