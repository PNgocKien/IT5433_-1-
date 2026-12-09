# Tasks: Dynamic Appointment Rescheduling & Waiting List Management

## 1. Database Schema & Migration (T1)
- [ ] 1.1 Mở rộng `src/db/migrate.js`: cập nhật constraint `slots.status` hỗ trợ `'reserved'`, tạo bảng `waiting_list`, `slot_offers`, `waiting_list_audit_logs` và các index (`idx_waiting_list_matching`, `idx_slot_offers_timeout`, `one_pending_offer_per_slot`).
- [ ] 1.2 Chạy `npm run db:migrate` và `npm test` để xác nhận 14 test cũ vẫn pass.

## 2. Repositories Layer (T2)
- [ ] 2.1 Mở rộng `src/repositories/slotRepository.js`: thêm hàm khóa dòng `findByIdForUpdate`, cập nhật trạng thái `reserved` / `available` / `booked`.
- [ ] 2.2 Tạo `src/repositories/waitingListRepository.js`: SQL thuần tham số hóa cho đăng ký chờ, xem theo bệnh nhân/staff, tìm ứng viên phù hợp nhất (`High > Medium > Normal > FIFO`, loại trừ trùng lịch), cập nhật trạng thái & `timeout_count`.
- [ ] 2.3 Tạo `src/repositories/slotOfferRepository.js`: SQL thuần tạo offer, cập nhật trạng thái (`accepted` với điều kiện `expires_at > NOW()`, `rejected`, `expired`, `overridden`), quét offer quá hạn bằng `FOR UPDATE SKIP LOCKED`.
- [ ] 2.4 Tạo `src/repositories/auditLogRepository.js`: ghi nhận lịch sử đổi ưu tiên và Manual Override.

## 3. Services & Background Worker (T3)
- [ ] 3.1 Tạo `src/services/waitingListService.js`: triển khai nghiệp vụ đăng ký/hủy chờ (kiểm tra quyền sở hữu), quét hàng chờ khi có slot trống (kiểm tra cut-off ≥ 30 phút), xử lý `acceptProposal` / `rejectProposal` trong Transaction, xử lý Staff `updatePriority` và `manualOverride`.
- [ ] 3.2 Mở rộng `src/services/appointmentService.js`: gắn hook kích hoạt `waitingListService.processAvailableSlot(slotId)` sau khi hủy lịch thành công.
- [ ] 3.3 Tạo `src/services/timeoutWorker.js` và tích hợp vào `server.js`: chạy `setInterval` quét đề xuất quá hạn 15 phút và dọn dẹp khi shutdown.

## 4. Routes & API Endpoints (T4)
- [ ] 4.1 Tạo `src/routes/waitingList.routes.js`: `POST /api/waiting-list`, `GET /api/waiting-list/my`, `DELETE /api/waiting-list/:id`, `GET /api/waiting-list`, `PATCH /api/waiting-list/:id/priority`, `POST /api/waiting-list/manual-override`.
- [ ] 4.2 Tạo `src/routes/proposals.routes.js`: `GET /api/proposals/my`, `POST /api/proposals/:id/accept`, `POST /api/proposals/:id/reject`.
- [ ] 4.3 Đăng ký routes mới trong `src/app.js` (hoặc `server.js`).

## 5. Frontend UI & Unit/Integration Tests (T5)
- [ ] 5.1 Cập nhật giao diện trong `public/`: nút đăng ký chờ khi hết slot, pop-up/banner đề xuất kèm đếm ngược 15 phút cho Patient, bảng quản lý hàng chờ & Manual Override cho Staff.
- [ ] 5.2 Tạo `tests/waitlist.test.js`: kiểm thử đầy đủ các kịch bản Acceptance Criteria (đăng ký, matching ưu tiên + FIFO, trùng lịch, accept, reject, timeout 15p, race condition, manual override, quyền sở hữu).
- [ ] 5.3 Chạy toàn bộ `npm test` (14 test cũ + test mới đều pass).
