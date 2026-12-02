# Quy trình làm việc & Triển khai RoomBook (Workflow Log)

Tài liệu này ghi lại quy trình phối hợp thực tế giữa Stakeholder/Khách hàng và AI Agent cho dự án **RoomBook** (`project_demo_slot_3_4`), từ khâu chuẩn bị công cụ đến chốt MVP, lập kế hoạch và triển khai từng bước có kiểm chứng.

---

## Bước 1 — Thiết lập Workspace, Skills & MCP
1. **Khoanh vùng phạm vi làm việc:** Chốt quyền đọc skill từ thư mục cha và chỉ tạo/sửa file trong phạm vi workspace `Demo_slot_3_4`.
2. **Cài đặt plugin & skills (`obra/superpowers`):** Tải bộ plugin chuẩn vào `.agents/plugins/superpowers/` (và `.agents/skills/`) để sử dụng các quy trình `brainstorming`, `writing-plans`, `test-driven-development`, `verification-before-completion`.
3. **Cấu hình & kiểm tra kết nối MCP:**
   - Rà soát `~/.gemini/config/mcp_config.json`, chuẩn hóa cấu hình **Supabase MCP** dùng `serverUrl` với `project_ref=mtrxqzwjunljcnnpmhun&read_only=true&features=database,docs` và `Authorization: Bearer sbp_...`.
   - Kiểm chứng kết nối thực tế bằng tool `list_tables` trước khi bắt đầu thiết kế DB.

---

## Bước 2 — Khảo sát hiện trạng mã nguồn & tài liệu
1. Đọc tài liệu dự án ([01-project-brief.md](01-project-brief.md), [05-verification-checklist.md](05-verification-checklist.md)) và mã nguồn starter (`package.json`, `src/data.ts`, `src/App.tsx`).
2. Xác định rõ phần đã có và phần còn thiếu:
   - **Đã có:** React 19 + Vite + CSS/GSAP với 3 view (`overview`, `schedule`, `learning`) và bộ lọc phòng trên giao diện.
   - **Chưa có:** Dữ liệu mới là mẫu tĩnh (`src/data.ts`), chưa có ngày/giờ kết thúc, chưa có Auth, chưa có Backend API hay Database thật.

---

## Bước 3 — Brainstorming & Chốt phạm vi MVP (`superpowers:brainstorming`)
Thống nhất từng quyết định kiến trúc qua các vòng hỏi – so sánh phương án – chốt lựa chọn (chưa viết code):
1. **Auth & Quyền sở hữu:** Chọn **Supabase Auth (Email + Mật khẩu)**, backend xác minh JWT để lấy `user_id` (`401` nếu chưa đăng nhập, `403` nếu hủy lịch người khác).
2. **Quy tắc thời gian:** Khung `07:00 – 22:00`, bước 30 phút, thời lượng `30 phút – 4 giờ`, đặt trước tối đa 30 ngày, múi giờ `Asia/Ho_Chi_Minh`, khoảng nửa mở `[start, end)` cho phép 2 lịch liền kề, chặn đặt quá khứ (`400`).
3. **Cơ chế Hủy & Chống trùng đồng thời:** Soft-cancel (`status = 'confirmed' | 'cancelled'`), lịch đã hủy nhả chỗ ngay và đặt lại được; chống race condition ở tầng DB bằng **Postgres Exclusion Constraint (`EXCLUDE USING gist`)** trả `409 Conflict`.
4. **Kiến trúc & Hosting:** Tái sử dụng nguyên React/Vite UI hiện tại, kết hợp **Vercel Serverless Functions (`api/*`)** và **Supabase Cloud** (Auth + Postgres); cấm dùng `localStorage` giả lập persistence.
5. **Chốt 7 modules MVP:** Auth, Xem lịch, Đặt phòng, Chống trùng, Lịch của tôi, Hủy & Quyền sở hữu, Nghiệm thu & Deploy (cắt Admin CRUD, thanh toán, lịch lặp, SMS/email, duyệt nhiều cấp khỏi MVP).

---

## Bước 4 — Lập kế hoạch triển khai chi tiết (`superpowers:writing-plans`)
1. Lập kế hoạch 9 tasks tại [2026-12-02-roombook-mvp-plan.md](superpowers/plans/2026-12-02-roombook-mvp-plan.md).
2. Mỗi task đều gắn đủ 8 thông tin: **Mục tiêu, AC ID, Input/Output, File dự kiến, Phụ thuộc, Cách kiểm tra, Bằng chứng, Điều kiện chuyển nghiệm thu**.
3. Liệt kê rõ **quyền dịch vụ ngoài** cần chuẩn bị (Supabase SQL/keys, Vercel Env Vars, GitHub push/PR) và chốt 4 câu hỏi mở (`Q-OPEN-1` → `Q-OPEN-4`).

---

## Bước 5 — Đồng bộ GitHub Repo, Labels & Issues
1. Chuyển remote `origin` sang `https://github.com/TLV1335/demo-slot-3-4.git`, thêm `.agents/` vào `.gitignore` và push nhánh `main`.
2. Tạo 9 GitHub Issues (`#1`–`#9`), sau đó kiểm tra đối chiếu và chuẩn hóa lại bộ **11 labels** (`size:S/M`, `phase-1-flow`, `needs-verification`, `ci`, `mod:*`) cùng mẫu nội dung 7 mục (`Obj`, `Scope`, `AC ID`, `Dependency`, `Checklist verify`, `Owner/Reviewer`, `Evidence`) sau khi người dùng duyệt bản xem trước.

---

## Bước 6 — Triển khai theo từng Task & Nghiệm thu (Đang thực hiện)
* **Task 1 (Đang thực hiện):** Tạo [001_init_roombook.sql](../supabase/migrations/001_init_roombook.sql) và [seed.sql](../supabase/seed.sql) → chạy lên Supabase Cloud (`mtrxqzwjunljcnnpmhun`) + tạo 2 tài khoản test → kiểm chứng lại qua Supabase MCP trước khi đóng Issue `#1` và chuyển sang **Task 2 – Task 9**.
