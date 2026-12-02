# RoomBook MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task after the user approves this plan and resolves the open decisions below. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nâng cấp RoomBook từ React UI tĩnh (`src/App.tsx`, `src/data.ts`) thành ứng dụng đặt phòng học nhóm đầy đủ Auth, Xem lịch, Đặt phòng, Chống trùng đồng thời, Lịch của tôi, Hủy theo quyền sở hữu và Deploy thật trên **Vercel + Supabase Cloud**.

**Architecture:** Tái sử dụng toàn bộ giao diện React 19 + Vite + CSS/GSAP hiện tại trong `src/App.tsx` và `src/App.css`. Tách lớp API qua **Vercel Serverless Functions** (`api/*`) dùng `SUPABASE_SERVICE_ROLE_KEY` để xác minh JWT từ **Supabase Auth**, kiểm tra nghiệp vụ giờ `Asia/Ho_Chi_Minh` và thực thi ghi/hủy trên **Supabase Postgres** (chống trùng tuyệt đối ở tầng DB bằng `EXCLUDE USING gist`). Không sử dụng `localStorage` hay mock data để giả lập persistence.

**Tech Stack:** React 19, TypeScript, Vite, GSAP, Vercel Serverless Functions (`@vercel/node`), Supabase (`@supabase/supabase-js`, Postgres + `btree_gist`), Vitest + Supertest / Testing Library.

**Spec / Context:** [docs/01-project-brief.md](../../01-project-brief.md) & [docs/05-verification-checklist.md](../../05-verification-checklist.md).

---

## Global Constraints
- **Giữ nguyên UI & phong cách hiện tại:** Tái sử dụng `src/App.tsx`, `src/App.css` (header, `overview`, `schedule`, `rooms-showcase`, bộ lọc phòng). Không đập đi xây lại giao diện mới.
- **Persistence thật 100%:** Mọi lịch đặt phòng và trạng thái hủy phải đọc/ghi qua API + Supabase Postgres; reload trình duyệt vẫn giữ đúng dữ liệu. Cấm dùng `localStorage` hay mảng hằng số trong `src/data.ts` để thay thế DB.
- **Quy tắc thời gian (`Asia/Ho_Chi_Minh`):** Khung `07:00 – 22:00`, bước 30 phút, thời lượng từ 30 phút đến 4 giờ/lượt, chặn đặt thời điểm quá khứ, khoảng nửa mở `[start, end)` (hai lịch liền kề như `09:00–10:00` và `10:00–11:00` được phép).
- **Quy tắc quyền & xung đột:** Chưa đăng nhập → `401`; dữ liệu sai/ngoài giờ/quá khứ → `400`; hủy lịch của người khác → `403`; đặt trùng giờ / race condition → `409`; thao tác bị từ chối tuyệt đối không làm thay đổi DB.
- **Bảo mật:** `SUPABASE_SERVICE_ROLE_KEY` chỉ nằm ở Vercel Serverless `api/*` (env server), không bao giờ lộ ra `VITE_*` hay mã React client.

## Review Focus (5 rủi ro cần test chặt)
1. **Lệch múi giờ UTC vs `Asia/Ho_Chi_Minh` (+07:00):** Đặt `09:00` giờ VN nhưng client/server chuyển sang UTC bị lệch ngày hoặc sai check `07:00–22:00`.
2. **Race condition (2 request đồng thời):** Hai user gửi `POST /api/bookings` cùng phòng/cùng giờ ở cùng mili-giây; Postgres `23P01` phải chặn 1 request và trả `409`, không có 2 dòng `confirmed` chồng nhau.
3. **Bypass UI gọi thẳng API hủy lịch người khác:** User B lấy `bookingId` của User A và gọi `POST /api/bookings/:id/cancel` bằng JWT của User B → API phải trả `403 Forbidden`, DB giữ nguyên `status = 'confirmed'`.
4. **Đặt lại khung giờ đã hủy:** User A đặt `09:00–10:00`, hủy (`status = 'cancelled'`), sau đó User B đặt lại đúng `09:00–10:00` → phải thành công (`201`).
5. **Token hết hạn / thiếu header khi reload:** Reload trang khi chưa login hoặc token hết hạn → UI hiển thị trạng thái chưa đăng nhập sạch sẽ, API bảo vệ trả `401`, không crash trang.

---

## Quyền dịch vụ ngoài cần chuẩn bị trước khi triển khai
1. **Supabase Cloud (`project_ref: mtrxqzwjunljcnnpmhun`):**
   - Hiện MCP Supabase trong `mcp_config.json` đang ở chế độ `read_only=true`. Để chạy SQL migration (bật `btree_gist`, tạo bảng `rooms`, `bookings`, RLS), cần **quyền ghi** qua **Supabase Dashboard → SQL Editor** (hoặc gỡ `read_only=true` với PAT có quyền write nếu muốn agent chạy trực tiếp).
   - Cần lấy 3 khóa từ **Project Settings → API**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, và `SUPABASE_SERVICE_ROLE_KEY` (lưu riêng ở `.env.local` và Vercel Env, không commit).
   - Cần tạo sẵn (hoặc cấp quyền tạo qua Admin API) **2 tài khoản test** trong Supabase Auth (`sv1@roombook.test`, `sv2@roombook.test`) để test luồng `403` và `409`.
2. **Vercel Hosting:**
   - Cần quyền liên kết repo Git với Vercel Project và khai báo Environment Variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) cho cả **Preview** và **Production**.
3. **GitHub Repository:**
   - Cần quyền push nhánh tính năng / mở PR trên repo nhóm để lưu bằng chứng review/diff cho Slot 4.

## Quyết định đã chốt (2026-12-02)
1. **Q-OPEN-1 (Hiển thị lịch đã hủy trong "Lịch của tôi"):** Hiển thị cả lịch `confirmed` và `cancelled` kèm badge trạng thái rõ ràng. *(Đã chốt theo đề xuất)*
2. **Q-OPEN-2 (Auth UI):** Có cả **Đăng nhập** và **Đăng ký** (Email + Password qua Supabase Auth) bên cạnh 2 tài khoản test seed sẵn. *(Đã chốt theo đề xuất)*
3. **Q-OPEN-3 (Tab `learning` trên bản Deploy):** Điều khiển hiển thị bằng cờ `VITE_SHOW_PLAYBOOK=false` khi demo khách hàng/production. *(Đã chốt theo đề xuất)*
4. **Q-OPEN-4 (Giới hạn đặt trước tối đa):** Cho phép đặt từ hôm nay đến tối đa **30 ngày** tới. *(Đã chốt theo đề xuất)*

---

## Danh sách Tasks chi tiết (9 Tasks)

### Task 1: Khởi tạo Schema Postgres, Constraint chống trùng & Seed Data trên Supabase Cloud
- **Mục tiêu:** Tạo hạ tầng DB thật cho RoomBook gồm bảng `rooms`, bảng `bookings`, extension `btree_gist`, constraint `EXCLUDE USING gist` chống trùng `[start_at, end_at)` cho bản ghi `confirmed`, và seed 3 phòng chuẩn (`a`, `b`, `c`) + 2 user Auth test.
- **AC ID:** `AC-DB-1`, `AC-CONFLICT-1`
- **Input / Output:**
  - *Input:* File SQL migration (`supabase/migrations/001_init_roombook.sql`).
  - *Output:* Bảng `public.rooms` (3 dòng: Phòng A/6, Phòng B/10, Phòng C/4), bảng `public.bookings` có `bookings_no_overlap` exclusion constraint (`WHERE (status = 'confirmed')`), và 2 user test trong `auth.users`.
- **File dự kiến:**
  - Create: `supabase/migrations/001_init_roombook.sql`
  - Create: `supabase/seed.sql`
- **Phụ thuộc:** Không (`Blocked by: none`) — Cần quyền chạy SQL trên Supabase Dashboard hoặc MCP write.
- **Cách kiểm tra:**
  - Gọi Supabase MCP `list_tables` (`schemas: ["public"], verbose: true`) và `execute_sql` kiểm tra `SELECT * FROM rooms;` và thử insert 2 dòng trùng giờ cùng phòng vào `bookings` bằng SQL transaction test (rollback sau khi check lỗi `23P01`).
- **Bằng chứng:** Output `list_tables` hiển thị đủ cột/PK/FK/constraint; log lỗi `23P01` khi thử insert trùng và thành công khi insert 2 lịch liền kề hoặc sau khi đổi `status = 'cancelled'`.
- **Điều kiện chuyển nghiệm thu:** Cả `rooms` và `bookings` tồn tại trên Supabase Cloud; constraint `23P01` hoạt động đúng cho `[start, end)` và bỏ qua `cancelled`.

---

### Task 2: Domain Logic & Validation dùng chung (Múi giờ `Asia/Ho_Chi_Minh`, bước 30 phút, `[start, end)`)
- **Mục tiêu:** Viết module thuần (pure functions) validate dữ liệu đặt phòng và chuyển đổi ngày + giờ VN (`YYYY-MM-DD`, `HH:mm`) sang `timestamptz` chuẩn ISO UTC để dùng thống nhất ở cả Backend API và Frontend.
- **AC ID:** `AC-BOOK-1`, `AC-CONFLICT-2`
- **Input / Output:**
  - *Input:* `{ roomId, date, startTime, endTime, title, now? }`.
  - *Output:* `{ ok: true, data: { roomId, startAtIso, endAtIso, title } }` hoặc `{ ok: false, code: 'VALIDATION_ERROR', message }`.
- **File dự kiến:**
  - Create: `shared/booking-rules.ts`
  - Test: `tests/unit/booking-rules.test.ts`
- **Phụ thuộc:** `Blocked by: none`
- **Cách kiểm tra:**
  - Chạy `npx vitest run tests/unit/booking-rules.test.ts` kiểm tra đủ các case: `start >= end` (reject), giờ lẻ `09:15` (reject), ngoài `07:00–22:00` (reject), quá 4 giờ hoặc dưới 30 phút (reject), đặt ngày/giờ quá khứ (reject), thiếu `title`/`roomId` (reject), `09:00–10:00` hợp lệ (pass).
- **Bằng chứng:** Terminal log Vitest pass 100% các test case biên thời gian và múi giờ `+07:00`.
- **Điều kiện chuyển nghiệm thu:** Toàn bộ unit tests trong `booking-rules.test.ts` pass không skip, không còn logic parse giờ rời rạc ở nơi khác.

---

### Task 3: Tích hợp Supabase Auth Client & Server JWT Verification Middleware
- **Mục tiêu:** Thiết lập Supabase Client cho React (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), tạo màn hình/modal Đăng nhập (và Đăng ký theo Q-OPEN-2) trong UI hiện tại, và viết helper xác minh JWT ở Vercel Serverless (`api/_lib/auth.ts`) trả `401` khi thiếu/sai token.
- **AC ID:** `AC-AUTH-1`, `AC-AUTH-2`
- **Input / Output:**
  - *Input:* Email + Password từ UI; `Authorization: Bearer <jwt>` gửi lên `api/*`.
  - *Output:* Session hợp lệ phía client (giữ qua reload); phía server trả về `{ userId, email }` hoặc HTTP `401 Unauthorized`.
- **File dự kiến:**
  - Create: `src/lib/supabase.ts`
  - Create: `api/_lib/supabase-admin.ts`
  - Create: `api/_lib/auth.ts`
  - Modify: `src/App.tsx` (thêm nút Đăng nhập / hiển thị email người dùng + Đăng xuất trên header hiện tại)
  - Create: `.env.example`
  - Test: `tests/api/auth.test.ts`
- **Phụ thuộc:** `Blocked by: Task 1` (cần Supabase project & tài khoản test).
- **Cách kiểm tra:**
  - Chạy `npx vitest run tests/api/auth.test.ts` (test token thiếu/sai → `401`, token hợp lệ → trả `userId`).
  - Đăng nhập trên UI bằng `sv1@roombook.test`, nhấn F5 reload trang xác nhận vẫn giữ trạng thái đã đăng nhập.
- **Bằng chứng:** Output test `401` + ảnh/DOM header hiển thị đúng tài khoản đang đăng nhập sau khi reload.
- **Điều kiện chuyển nghiệm thu:** API không bao giờ tin `userId` do client tự truyền trong body; danh tính luôn lấy từ JWT đã verify bởi Supabase.

---

### Task 4: API Đọc Phòng & Lịch (`GET /api/rooms`, `GET /api/bookings`) + Nối vào Giao diện Xem Lịch hiện tại
- **Mục tiêu:** Thay thế dữ liệu mẫu tĩnh trong `src/data.ts` (`rooms`, `bookings`) bằng API thật đọc từ Supabase Postgres theo **ngày** và **phòng**, tái sử dụng nguyên UI `overview` và `schedule` trong `src/App.tsx`.
- **AC ID:** `AC-VIEW-1`, `AC-VIEW-2`
- **Input / Output:**
  - *Input:* `GET /api/rooms`, `GET /api/bookings?date=YYYY-MM-DD&roomId=all|a|b|c`.
  - *Output:* JSON `{ rooms: [...] }` và `{ bookings: [...] }` (chỉ trả các lịch `status = 'confirmed'` kèm tên/email người đặt rút gọn hoặc cờ `isOwner`).
- **File dự kiến:**
  - Create: `api/rooms.ts`
  - Create: `api/bookings/index.ts` (nhánh `GET`)
  - Create: `src/lib/api-client.ts`
  - Modify: `src/App.tsx` (thêm chọn ngày trên tab `schedule`, fetch `/api/rooms` & `/api/bookings`, loading/error state; giữ `src/data.ts` chỉ cho `features`/`prompts` tĩnh nếu còn dùng tab learning)
  - Test: `tests/api/get-bookings.test.ts`
- **Phụ thuộc:** `Blocked by: Task 1, Task 3`
- **Cách kiểm tra:**
  - Gọi `GET /api/rooms` và `GET /api/bookings?date=2026-12-02&roomId=a` qua test/curl; trên UI đổi bộ lọc phòng (`Phòng A`, `Phòng B`, `Tất cả`) và đổi ngày.
- **Bằng chứng:** Network response JSON thật từ Supabase Postgres + ảnh/UI danh sách phòng và lịch lọc đúng ngày/phòng, không lẫn phòng khác hay lịch đã hủy.
- **Điều kiện chuyển nghiệm thu:** Tắt hẳn mảng `bookings` mẫu trong `src/data.ts`; reload trang vẫn hiển thị dữ liệu từ API.

---

### Task 5: API Tạo Lịch Đặt Phòng (`POST /api/bookings`) kèm Chống trùng Atomically (`400` / `401` / `409`)
- **Mục tiêu:** Xử lý tạo lịch đặt phòng mới trong `api/bookings/index.ts` (nhánh `POST`), xác minh JWT (`401`), validate nghiệp vụ qua `shared/booking-rules.ts` (`400`), ghi vào Postgres và bắt mã lỗi `23P01` để trả HTTP `409 Conflict`.
- **AC ID:** `AC-BOOK-1`, `AC-CONFLICT-1`
- **Input / Output:**
  - *Input:* Header `Authorization: Bearer <jwt>` + Body `{ roomId, date, startTime, endTime, title }`.
  - *Output:* `201 Created` (`{ booking }`) khi hợp lệ; `400` khi sai dữ liệu/ngoài giờ/quá khứ; `401` khi chưa login; `409` khi trùng lịch hoặc xung đột đồng thời; DB không đổi khi từ chối.
- **File dự kiến:**
  - Modify: `api/bookings/index.ts` (thêm handler `POST`)
  - Test: `tests/api/create-booking.test.ts`
- **Phụ thuộc:** `Blocked by: Task 1, Task 2, Task 3`
- **Cách kiểm tra:**
  - Chạy `npx vitest run tests/api/create-booking.test.ts`: test tạo hợp lệ (`201`), tạo `09:00–10:00` rồi `09:30–10:30` cùng phòng (`409`), `10:00–11:00` liền kề (`201`), khác phòng cùng giờ (`201`), `start >= end` (`400`), và kiểm tra số dòng DB không đổi khi bị `400`/`409`.
- **Bằng chứng:** Request/response log cho từng mã `201`, `400`, `401`, `409` và query DB trước/sau thao tác bị từ chối.
- **Điều kiện chuyển nghiệm thu:** Tất cả case kiểm thử trong `create-booking.test.ts` pass; `POST` không nhận `user_id` từ body.

---

### Task 6: Form Đặt Phòng & Phản hồi Lỗi/Thành công trên Giao diện hiện tại
- **Mục tiêu:** Bổ sung form/modal **Đặt phòng** ngay trong UI RoomBook (`src/App.tsx`), tái sử dụng style `rb-*` của `src/App.css`, gọi `POST /api/bookings`, tự cập nhật lịch sau khi đặt thành công và hiển thị thông báo rõ ràng khi server trả `400`/`401`/`409`.
- **AC ID:** `AC-BOOK-2`, `AC-VIEW-3`
- **Input / Output:**
  - *Input:* Người dùng chọn phòng, ngày, giờ bắt đầu, giờ kết thúc (dropdown bước 30p), nhập mục đích, bấm Đặt phòng.
  - *Output:* Lịch mới xuất hiện ngay trên bảng lịch và giữ nguyên sau F5; nếu trùng giờ/lỗi nhập liệu, UI giữ form và hiển thị thông báo lỗi cụ thể từ API.
- **File dự kiến:**
  - Create: `src/components/BookingModal.tsx` (hoặc tích hợp gọn vào `src/App.tsx` + `src/App.css`)
  - Modify: `src/App.tsx` (gắn nút "Đặt phòng" trên view `schedule` và thẻ phòng)
  - Modify: `src/App.css`
  - Test: `tests/ui/booking-flow.test.tsx`
- **Phụ thuộc:** `Blocked by: Task 4, Task 5`
- **Cách kiểm tra:**
  - Chạy `npx vitest run tests/ui/booking-flow.test.tsx` + test tay trên trình duyệt: đặt lịch `09:00–10:00`, F5 reload kiểm tra lịch vẫn còn, thử đặt `09:30–10:30` xác nhận UI báo lỗi trùng giờ.
- **Bằng chứng:** Log Network tab (`POST /api/bookings` `201` và `409`, `GET /api/bookings` sau reload) + screenshot UI.
- **Điều kiện chuyển nghiệm thu:** Luồng tạo lịch + reload + báo lỗi trùng hoạt động thật qua API, không lưu state giả ở `localStorage`.

---

### Task 7: API "Lịch của tôi" & Hủy lịch theo Quyền sở hữu (`GET /api/my-bookings`, `POST /api/bookings/:id/cancel`)
- **Mục tiêu:** Cung cấp endpoint lấy danh sách lịch của chính user đang đăng nhập và endpoint soft-cancel (`status = 'cancelled'`, `cancelled_at = now()`) có kiểm tra chặt `booking.user_id === userId` (sai chủ trả `403 Forbidden`).
- **AC ID:** `AC-MINE-1`, `AC-CANCEL-1`, `AC-CANCEL-2`
- **Input / Output:**
  - *Input:* `GET /api/my-bookings` (JWT); `POST /api/bookings/:id/cancel` (JWT + `id`).
  - *Output:* `200 OK` (danh sách lịch của user hoặc booking đã đổi `status = 'cancelled'`); `403 Forbidden` nếu user B cố hủy lịch user A; `404` nếu không tồn tại; `400` nếu lịch đã hủy trước đó.
- **File dự kiến:**
  - Create: `api/my-bookings.ts`
  - Create: `api/bookings/[id]/cancel.ts`
  - Test: `tests/api/cancel-ownership.test.ts`
- **Phụ thuộc:** `Blocked by: Task 5`
- **Cách kiểm tra:**
  - Chạy `npx vitest run tests/api/cancel-ownership.test.ts`:
    1. User A tạo lịch → `GET /api/my-bookings` của User A thấy, User B không thấy.
    2. User B gọi `POST /api/bookings/:id/cancel` → nhận `403`, DB vẫn là `confirmed`.
    3. User A gọi `POST /api/bookings/:id/cancel` → nhận `200`, DB thành `cancelled`.
    4. User B đặt lại đúng khung giờ vừa hủy → nhận `201`.
- **Bằng chứng:** Log request/response 2 token khác nhau (`sv1` vs `sv2`) và trạng thái DB trước/sau khi gọi `cancel`.
- **Điều kiện chuyển nghiệm thu:** Chặn 100% thao tác hủy chéo qua HTTP trực tiếp (không phụ thuộc UI ẩn nút).

---

### Task 8: Giao diện "Lịch của tôi" & Nút Hủy lịch + Tải lại trang
- **Mục tiêu:** Thêm view/tab **"Lịch của tôi"** trong `src/App.tsx` (dùng chung thiết kế `rb-*` hiện có) hiển thị các lịch của tài khoản đang đăng nhập kèm nút **Hủy lịch** (chỉ hiện với lịch `confirmed`), đồng bộ lại lịch phòng ngay sau khi hủy.
- **AC ID:** `AC-MINE-2`, `AC-CANCEL-3`
- **Input / Output:**
  - *Input:* User mở tab "Lịch của tôi" và bấm "Hủy lịch" trên một lịch `confirmed`.
  - *Output:* UI cập nhật trạng thái `cancelled`, lịch biến mất khỏi lịch chiếm chỗ ở tab `schedule`, reload trang vẫn giữ đúng trạng thái `cancelled`.
- **File dự kiến:**
  - Modify: `src/App.tsx`
  - Modify: `src/App.css`
  - Test: `tests/ui/my-bookings.test.tsx`
- **Phụ thuộc:** `Blocked by: Task 6, Task 7`
- **Cách kiểm tra:**
  - Chạy `npx vitest run tests/ui/my-bookings.test.tsx` + test tay: User A đặt → xem ở "Lịch của tôi" → bấm Hủy → F5 reload → chuyển sang tab `schedule` thấy khung giờ trống → User B đặt lại được khung đó.
- **Bằng chứng:** Network log + UI screenshot trước/sau hủy và sau reload.
- **Điều kiện chuyển nghiệm thu:** Không còn nút hủy giả; mọi thay đổi phản ánh đúng dữ liệu DB thật.

---

### Task 9: Kiểm thử Đồng thời (Concurrency), Nghiệm thu Checklist & Deploy lên Vercel
- **Mục tiêu:** Chạy kiểm thử 2 request đồng thời (`Promise.all`) vào cùng khung giờ, hoàn thành toàn bộ bảng `Evidence index` theo `docs/05-verification-checklist.md`, cấu hình `vercel.json` + Env Vars và deploy lên Vercel kết nối Supabase Cloud.
- **AC ID:** `AC-QA-1`, `AC-DEPLOY-1`
- **Input / Output:**
  - *Input:* Code hoàn chỉnh + Supabase Cloud (`mtrxqzwjunljcnnpmhun`) + tài khoản Vercel.
  - *Output:* URL production hoạt động trên Vercel (`https://<app>.vercel.app`), `tests/e2e/concurrency.test.ts` pass, và báo cáo nghiệm thu `docs/verification-report.md` điền đủ bằng chứng thật (đã che bí mật).
- **File dự kiến:**
  - Create: `vercel.json` (rewrite `/api/*` và SPA fallback)
  - Create: `tests/e2e/concurrency.test.ts`
  - Create: `docs/verification-report.md`
- **Phụ thuộc:** `Blocked by: Task 8` + quyền Vercel & Env Vars.
- **Cách kiểm tra:**
  - Chạy `npm run lint && npm run build && npx vitest run`.
  - Chạy `tests/e2e/concurrency.test.ts` bắn 2 request `POST /api/bookings` song song bằng `Promise.all` → kiểm tra 1 cái `201`, 1 cái `409`, DB chỉ có 1 bản ghi `confirmed`.
  - Mở URL Vercel production kiểm tra đủ luồng Auth → Đặt phòng → Reload → Hủy → Đặt lại (kiểm tra DevTools không lộ `SERVICE_ROLE_KEY`).
- **Bằng chứng:** Log chạy `vitest`, `npm run build`, kết quả `Promise.all` (2 response + query DB cuối), URL Vercel live, và bảng `Evidence index` đánh dấu đầy đủ.
- **Điều kiện chuyển nghiệm thu:** Tất cả 12 tình huống trong `docs/05-verification-checklist.md` đạt, có commit SHA/link PR và không còn secret trong repo.
