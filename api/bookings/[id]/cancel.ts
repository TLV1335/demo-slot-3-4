import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireAuth } from "../../_lib/auth.js";
import { getSupabaseAdmin } from "../../_lib/supabase-admin.js";

export async function handleCancelBooking(
  req: Pick<VercelRequest, "headers" | "query">,
  res: Pick<VercelResponse, "status" | "json">,
  supabase: SupabaseClient,
) {
  const user = await requireAuth(req, res, supabase);
  if (!user) return;

  const bookingId = typeof req.query.id === "string" ? req.query.id.trim() : "";
  if (!bookingId) {
    res.status(400).json({ error: "Thiếu mã lịch cần hủy." });
    return;
  }

  const { data: existing, error: fetchError } = await supabase
    .from("bookings")
    .select("id, user_id, status")
    .eq("id", bookingId)
    .maybeSingle();

  if (fetchError) {
    res.status(500).json({ error: fetchError.message });
    return;
  }

  if (!existing) {
    res.status(404).json({ error: "Không tìm thấy lịch đặt phòng." });
    return;
  }

  if (existing.user_id !== user.userId) {
    res.status(403).json({ error: "Bạn không có quyền hủy lịch của người khác." });
    return;
  }

  if (existing.status === "cancelled") {
    res.status(400).json({ error: "Lịch này đã được hủy trước đó." });
    return;
  }

  const { data: updated, error: updateError } = await supabase
    .from("bookings")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
    })
    .eq("id", bookingId)
    .eq("user_id", user.userId)
    .select("id, room_id, user_id, user_email, title, start_at, end_at, status, created_at, cancelled_at")
    .single();

  if (updateError) {
    res.status(500).json({ error: updateError.message });
    return;
  }

  res.status(200).json({ booking: updated });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const supabase = getSupabaseAdmin();
  await handleCancelBooking(req, res, supabase);
}
