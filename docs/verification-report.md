# RoomBook MVP — Verification Report

Báo cáo đối chiếu các ca kiểm thử theo [05-verification-checklist.md](05-verification-checklist.md).

## 1. Kết quả kiểm thử tự động (Unit, API & Concurrency)
- `npm test` (`vitest run`):
  - `tests/unit/booking-rules.test.ts` — Kiểm tra khung `07:00–22:00`, bước 30p, `30p–4h`, quá khứ, >30 ngày, múi giờ `Asia/Ho_Chi_Minh`.
  - `tests/api/auth.test.ts` — Kiểm tra thiếu/sai JWT trả `401`, JWT hợp lệ trả `userId`.
  - `tests/api/bookings-api.test.ts` — Kiểm tra `400` validation, `23P01 → 409`, `403` hủy chéo, `200` soft-cancel chính chủ.
  - `tests/ui/booking-flow.test.tsx` — Kiểm tra modal hiển thị lỗi `409` mà không mất dữ liệu form.
  - `tests/e2e/concurrency.test.ts` — Kiểm tra 2 request `Promise.all` đồng thời trả đúng 1 `201` + 1 `409`.

## 2. Evidence Index (Live DB & Vercel — cập nhật sau khi chạy SQL migration & deploy)

| ID | Tình huống | Mong đợi | Trạng thái |
|---|---|---|---|
| E-01 | Tạo lịch hợp lệ | `201 Created`, lưu DB đúng phòng/giờ/user | Chờ chạy SQL migration & Vercel env |
| E-02 | Reload trang | Giữ session Auth + đọc lại lịch từ `/api/bookings` | Chờ chạy SQL migration & Vercel env |
| E-03 | Lọc phòng / ngày | Không lẫn phòng khác / ngày khác | Chờ chạy SQL migration & Vercel env |
| E-04 | Trùng giờ (`09:00–10:00` vs `09:30–10:30`) | `409 Conflict`, DB không đổi | Chờ chạy SQL migration & Vercel env |
| E-05 | Liền kề (`09:00–10:00` & `10:00–11:00`) | Cả 2 đều `201` | Chờ chạy SQL migration & Vercel env |
| E-06 | Hủy lịch người khác (`403`) | `403 Forbidden`, DB giữ `confirmed` | Chờ chạy SQL migration & Vercel env |
| E-07 | Hủy lịch của mình & đặt lại | `200` → `cancelled`, đặt lại khung đó `201` | Chờ chạy SQL migration & Vercel env |
