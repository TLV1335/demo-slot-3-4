import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getTodayVnDate, validateBookingInput, vnDateMinutesToUtc } from "../../shared/booking-rules.js";
import { requireAuth } from "../_lib/auth.js";
import { getSupabaseAdmin } from "../_lib/supabase-admin.js";

export async function handleGetBookings(
  req: Pick<VercelRequest, "query">,
  res: Pick<VercelResponse, "status" | "json">,
  supabase: SupabaseClient,
) {
  const dateParam = typeof req.query.date === "string" ? req.query.date.trim() : getTodayVnDate();
  const roomIdParam = typeof req.query.roomId === "string" ? req.query.roomId.trim() : "all";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    res.status(400).json({ error: "Tham số date phải có định dạng YYYY-MM-DD." });
    return;
  }

  const dayStartIso = vnDateMinutesToUtc(dateParam, 0).toISOString();
  const dayEndIso = vnDateMinutesToUtc(dateParam, 24 * 60).toISOString();

  let query = supabase
    .from("bookings")
    .select("id, room_id, user_id, user_email, title, start_at, end_at, status, created_at, cancelled_at")
    .eq("status", "confirmed")
    .lt("start_at", dayEndIso)
    .gt("end_at", dayStartIso)
    .order("start_at", { ascending: true });

  if (roomIdParam && roomIdParam !== "all") {
    query = query.eq("room_id", roomIdParam);
  }

  const { data, error } = await query;
  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.status(200).json({ date: dateParam, bookings: data ?? [] });
}

export async function handleCreateBooking(
  req: Pick<VercelRequest, "headers" | "body">,
  res: Pick<VercelResponse, "status" | "json">,
  supabase: SupabaseClient,
) {
  const user = await requireAuth(req, res, supabase);
  if (!user) return;

  const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
  const validation = validateBookingInput({
    roomId: typeof body.roomId === "string" ? body.roomId : "",
    date: typeof body.date === "string" ? body.date : "",
    startTime: typeof body.startTime === "string" ? body.startTime : "",
    endTime: typeof body.endTime === "string" ? body.endTime : "",
    title: typeof body.title === "string" ? body.title : "",
  });

  if (!validation.ok) {
    res.status(400).json({ error: validation.message });
    return;
  }

  const { data: roomRow, error: roomError } = await supabase
    .from("rooms")
    .select("id")
    .eq("id", validation.data.roomId)
    .maybeSingle();

  if (roomError) {
    res.status(500).json({ error: roomError.message });
    return;
  }
  if (!roomRow) {
    res.status(400).json({ error: "Phòng học không tồn tại." });
    return;
  }

  const { data, error } = await supabase
    .from("bookings")
    .insert({
      room_id: validation.data.roomId,
      user_id: user.userId,
      user_email: user.email,
      title: validation.data.title,
      start_at: validation.data.startAtIso,
      end_at: validation.data.endAtIso,
      status: "confirmed",
    })
    .select("id, room_id, user_id, user_email, title, start_at, end_at, status, created_at")
    .single();

  if (error) {
    // 23P01: exclusion_violation from Postgres EXCLUDE USING gist constraint
    if (error.code === "23P01") {
      res.status(409).json({
        error: "Khung giờ này đã có người đặt trước. Vui lòng chọn phòng hoặc giờ khác.",
      });
      return;
    }
    res.status(500).json({ error: error.message });
    return;
  }

  res.status(201).json({ booking: data });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const supabase = getSupabaseAdmin();

  if (req.method === "GET") {
    await handleGetBookings(req, res, supabase);
    return;
  }

  if (req.method === "POST") {
    await handleCreateBooking(req, res, supabase);
    return;
  }

  res.status(405).json({ error: "Method not allowed" });
}
