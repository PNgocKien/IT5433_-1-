# Design: Modular Service with In-Process Scheduled Background Worker

## Context
- **Kiến trúc hiện tại:** Node.js 20, Express 4, PostgreSQL 16 (`pg` thuần, không ORM, không thêm runtime dependency).
- **Quyết định kiến trúc (từ Day 2 ADR):** Chọn **Phương án B — Modular Service with In-Process Scheduled Background Worker**.
- **Ràng buộc bất biến:** Giữ nguyên 16 REST APIs cũ và 14 integration tests cũ (`tests/api.test.js`); phân lớp `Route -> Service -> Repository` (Service không gọi Service khác); mọi thao tác đổi trạng thái slot phải nằm trong Transaction + `SELECT ... FOR UPDATE`.

## Goals / Non-Goals
- **Goals:** Tự động hóa 100% quy trình ghép nối hàng chờ và xử lý timeout 15 phút theo thời gian thực; đảm bảo an toàn đồng thời (Concurrency) và quyền sở hữu dữ liệu ở tầng Service.
- **Non-Goals:** Không tích hợp thanh toán trực tuyến, không cài Redis/RabbitMQ/BullMQ, không dùng AI ML dự đoán hủy lịch.

## Decisions

### 1. Tách module độc lập + In-Process Timeout Worker
- Tạo module riêng: `waitingList.routes.js`, `proposals.routes.js`, `waitingListService.js`, `waitingListRepository.js`, `slotOfferRepository.js`, `auditLogRepository.js`.
- Tạo `timeoutWorker.js` dùng `setInterval` (mỗi 30s) quét `slot_offers` quá hạn bằng `SELECT ... FROM slot_offers WHERE status = 'pending' AND expires_at < NOW() FOR UPDATE SKIP LOCKED`, đảm bảo an toàn khi server restart và không cần thư viện ngoài.
- Hỗ trợ biến môi trường `OFFER_TIMEOUT_MINUTES` (mặc định `15`) để dễ dàng kiểm thử tự động.

### 2. Data Model & State Transitions
- **Bảng `slots`:** Mở rộng `CHECK (status IN ('available', 'booked', 'reserved'))`.
- **Bảng `waiting_list`:** `id, patient_id, doctor_id (nullable), specialization_id, preferred_date, priority ('High'|'Medium'|'Normal'), status ('waiting'|'offered'|'fulfilled'|'cancelled'|'inactive'), timeout_count, created_at`.
- **Bảng `slot_offers`:** `id, slot_id, waiting_list_id, patient_id, status ('pending'|'accepted'|'rejected'|'expired'|'overridden'), expires_at, created_at` + Unique Index `one_pending_offer_per_slot`.
- **Bảng `waiting_list_audit_logs`:** `id, waiting_list_id, action, performed_by_user_id, old_value, new_value, reason, created_at`.

### 3. Concurrency & Security
- Dùng `BEGIN ... COMMIT` với `SELECT ... FOR UPDATE` trên `slots` và `slot_offers` khi `accept`, `reject`, `timeout`, và `manual-override`.
- Dùng câu lệnh cập nhật có điều kiện `expires_at > NOW()` khi bệnh nhân bấm Đồng ý.
- Kiểm tra `patient_id` thuộc về `req.user.patient_id` ở tầng Service để chống IDOR.

## Risks / Trade-offs
- **Memory leak khi tắt server:** Đăng ký `clearInterval` khi nhận `SIGINT`/`SIGTERM` và export hàm `stopTimeoutWorker()` cho test.
- **Tranh chấp giữa User Accept và Manual Override:** Transaction nào commit trước thắng; bên còn lại nhận `HTTP 409 Conflict` với thông báo tiếng Việt thân thiện.
