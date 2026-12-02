import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface AuthenticatedUser {
  userId: string;
  email: string;
}

/**
 * Extracts and verifies the Supabase Bearer JWT from the Authorization header.
 * Never trusts any client-supplied userId in the request body.
 */
export async function requireAuth(
  req: Pick<VercelRequest, "headers">,
  res: Pick<VercelResponse, "status" | "json">,
  supabaseAdmin: SupabaseClient,
): Promise<AuthenticatedUser | null> {
  const authHeader = req.headers.authorization;
  const token =
    typeof authHeader === "string" && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";

  if (!token) {
    res.status(401).json({ error: "Vui lòng đăng nhập để thực hiện thao tác này." });
    return null;
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user || !data.user.email) {
    res.status(401).json({ error: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn." });
    return null;
  }

  return {
    userId: data.user.id,
    email: data.user.email,
  };
}
