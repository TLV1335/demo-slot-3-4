import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireAuth } from "./_lib/auth.js";
import { getSupabaseAdmin } from "./_lib/supabase-admin.js";

export async function handleGetMyBookings(
  req: Pick<VercelRequest, "headers">,
  res: Pick<VercelResponse, "status" | "json">,
  supabase: SupabaseClient,
) {
  const user = await requireAuth(req, res, supabase);
  if (!user) return;

  const { data, error } = await supabase
    .from("bookings")
    .select("id, room_id, user_id, user_email, title, start_at, end_at, status, created_at, cancelled_at")
    .eq("user_id", user.userId)
    .order("start_at", { ascending: false });

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.status(200).json({ bookings: data ?? [] });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const supabase = getSupabaseAdmin();
  await handleGetMyBookings(req, res, supabase);
}
