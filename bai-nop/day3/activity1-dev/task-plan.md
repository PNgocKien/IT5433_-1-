# Task Plan — Dynamic Appointment Rescheduling & Waiting List Management

> **Dự án:** MedBook  
> **Giai đoạn:** Buổi 3 — Activity 1 (Bước 1: Plan & Task Decomposition)  
> **Nguồn tham chiếu:** `openspec/changes/waiting-list/tasks.md`, `bai-nop/day2/activity2/04-ArchitectureBlueprint.md`  
> **Phạm vi triển khai:** Toàn bộ 8 User Stories MVP (`US-01`, `US-02`, `US-03`, `US-04`, `US-05`, `US-06`, `US-07`, `US-10`, `US-11`).  

---

## 1. Danh sách Công việc Lập trình (Coding Tasks)

| ID | Nhóm / Module | Nội dung công việc | Tệp tác động | Phụ thuộc | Trạng thái |
| :---: | :--- | :--- | :--- | :---: | :---: |
| **T1.1** | Database | Mở rộng `slots.status` thêm `'reserved'`; tạo bảng `waiting_list`, `slot_offers`, `waiting_list_audit_logs` + các index. | `src/db/migrate.js` | — | [ ] |
| **T1.2** | Database | Chạy `db:migrate` và `npm test` xác nhận 14 test cũ vẫn pass. | `tests/api.test.js` | T1.1 | [ ] |
| **T2.1** | Repository | Bổ sung `findByIdForUpdate` và cập nhật trạng thái `reserved`/`available`/`booked` trong `slotRepository`. | `src/repositories/slotRepository.js` | T1.1 | [ ] |
| **T2.2** | Repository | Tạo `waitingListRepository.js` (SQL thuần tham số hóa: thêm, xem, hủy, tìm ứng viên `High > Medium > Normal > FIFO`, loại trừ trùng lịch). | `src/repositories/waitingListRepository.js` | T1.1 | [ ] |
| **T2.3** | Repository | Tạo `slotOfferRepository.js` (tạo offer, cập nhật `accepted` với `expires_at > NOW()`, `rejected`, `expired`, `overridden`, quét timeout bằng `FOR UPDATE SKIP LOCKED`). | `src/repositories/slotOfferRepository.js` | T1.1 | [ ] |
| **T2.4** | Repository | Tạo `auditLogRepository.js` ghi vết khi Staff đổi ưu tiên hoặc Manual Override. | `src/repositories/auditLogRepository.js` | T1.1 | [ ] |
| **T3.1** | Service | Tạo `waitingListService.js`: đăng ký/hủy chờ (kiểm tra quyền sở hữu `patient_id`), quét hàng chờ khi slot trống (cut-off $\ge 30$ phút), `acceptProposal` / `rejectProposal` trong Transaction, `updatePriority`, `manualOverride`. | `src/services/waitingListService.js` | T2.1–T2.4 | [ ] |
| **T3.2** | Service | Mở rộng `appointmentService.js`: gọi `waitingListService.processAvailableSlot(slotId)` sau khi hủy lịch thành công. | `src/services/appointmentService.js` | T3.1 | [ ] |
| **T3.3** | Worker | Tạo `timeoutWorker.js` (`setInterval` 30s) quét offer quá hạn 15 phút và chuyển tiếp; tích hợp vào `server.js` (có `clearInterval` khi shutdown). | `src/services/timeoutWorker.js`, `server.js` | T3.1 | [ ] |
| **T4.1** | Routes | Tạo `waitingList.routes.js` (6 endpoints cho Patient & Staff). | `src/routes/waitingList.routes.js` | T3.1 | [ ] |
| **T4.2** | Routes | Tạo `proposals.routes.js` (3 endpoints: `GET /my`, `POST /:id/accept`, `POST /:id/reject`). | `src/routes/proposals.routes.js` | T3.1 | [ ] |
| **T4.3** | App | Đăng ký routes mới vào Express app. | `src/app.js` / `server.js` | T4.1, T4.2 | [ ] |
| **T5.1** | Frontend | Cập nhật `public/`: nút đăng ký chờ, danh sách chờ cá nhân, pop-up đề xuất 15 phút (Patient), bảng quản lý & Manual Override (Staff). | `public/` | T4.3 | [ ] |
| **T5.2** | Testing | Tạo `tests/waitlist.test.js` kiểm thử toàn bộ Acceptance Criteria (Happy path, FIFO, trùng lịch, Timeout, Race condition, Manual Override, IDOR). | `tests/waitlist.test.js` | T4.3 | [ ] |

---

## 2. Kết quả Kiểm tra Nhất quán (Analyze)
* **OpenSpec Validation:** Đã kiểm tra cấu trúc `proposal.md`, `spec.md`, `design.md`, `tasks.md`.
* **Tuân thủ 8 nguyên tắc bất biến:**
  * Không sửa 16 API endpoints cũ; 14 test cũ giữ nguyên.
  * Không thêm runtime dependency ngoài `express` và `pg`.
  * Phân lớp nghiêm ngặt `Route -> Service -> Repository`, SQL thuần tham số hóa `$1, $2`.
  * Mọi chuyển đổi trạng thái slot/offer nằm trong Transaction + `SELECT ... FOR UPDATE`.
