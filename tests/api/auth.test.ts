import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { requireAuth } from "../../api/_lib/auth";

function createMockRes() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  return { status, json };
}

describe("requireAuth", () => {
  it("returns 401 when Authorization header is missing", async () => {
    const res = createMockRes();
    const fakeSupabase = { auth: { getUser: vi.fn() } } as unknown as SupabaseClient;

    const user = await requireAuth({ headers: {} }, res, fakeSupabase);
    expect(user).toBeNull();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("returns 401 when token is invalid", async () => {
    const res = createMockRes();
    const fakeSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: new Error("invalid") }),
      },
    } as unknown as SupabaseClient;

    const user = await requireAuth({ headers: { authorization: "Bearer bad-token" } }, res, fakeSupabase);
    expect(user).toBeNull();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("returns verified userId and email for valid JWT", async () => {
    const res = createMockRes();
    const fakeSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "user-123", email: "sv1@roombook.test" } },
          error: null,
        }),
      },
    } as unknown as SupabaseClient;

    const user = await requireAuth({ headers: { authorization: "Bearer good-jwt" } }, res, fakeSupabase);
    expect(user).toEqual({ userId: "user-123", email: "sv1@roombook.test" });
    expect(res.status).not.toHaveBeenCalled();
  });
});
