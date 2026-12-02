export interface RoomDto {
  id: string;
  name: string;
  capacity: number;
  location: string;
}

export interface BookingDto {
  id: string;
  room_id: string;
  user_id: string;
  user_email: string;
  title: string;
  start_at: string;
  end_at: string;
  status: "confirmed" | "cancelled";
  created_at: string;
  cancelled_at?: string | null;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new ApiError(res.status, data.error ?? `Lỗi API (${res.status})`);
  }
  return data;
}

export async function fetchRooms(): Promise<RoomDto[]> {
  const res = await fetch("/api/rooms");
  const data = await parseJsonResponse<{ rooms: RoomDto[] }>(res);
  return data.rooms;
}

export async function fetchBookings(date: string, roomId = "all"): Promise<BookingDto[]> {
  const params = new URLSearchParams({ date, roomId });
  const res = await fetch(`/api/bookings?${params.toString()}`);
  const data = await parseJsonResponse<{ bookings: BookingDto[] }>(res);
  return data.bookings;
}

export async function createBooking(
  token: string,
  payload: {
    roomId: string;
    date: string;
    startTime: string;
    endTime: string;
    title: string;
  },
): Promise<BookingDto> {
  const res = await fetch("/api/bookings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ booking: BookingDto }>(res);
  return data.booking;
}

export async function fetchMyBookings(token: string): Promise<BookingDto[]> {
  const res = await fetch("/api/my-bookings", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await parseJsonResponse<{ bookings: BookingDto[] }>(res);
  return data.bookings;
}

export async function cancelBooking(token: string, bookingId: string): Promise<BookingDto> {
  const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await parseJsonResponse<{ booking: BookingDto }>(res);
  return data.booking;
}
