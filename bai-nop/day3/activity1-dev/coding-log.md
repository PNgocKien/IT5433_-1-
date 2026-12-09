# Coding Log — Waiting List Management

> **Dự án:** MedBook  
> **Giai đoạn:** Buổi 3 — Activity 1 (Bước 3: Implement)  
> **Nhánh thực hiện:** `feature/waitlist` (OpenSpec change: `waiting-list`)  

## Nhật ký Triển khai

| Thời điểm | Task | Tệp tạo / sửa | Mô tả công việc đã thực hiện |
| :---: | :---: | :--- | :--- |
| T1 | DB Schema | `src/db/migrate.js`, `src/db/seed.js` | Mở rộng `slots.status` thêm `'reserved'`; tạo 3 bảng `waiting_list`, `slot_offers`, `waiting_list_audit_logs` cùng các index tối ưu và `one_pending_offer_per_slot`. |
| T2 | Repositories | `src/repositories/waitingListRepository.js`, `slotOfferRepository.js`, `auditLogRepository.js` | Viết toàn bộ câu lệnh SQL thuần tham số hóa (`$1, $2`), khóa dòng `FOR UPDATE` / `FOR UPDATE SKIP LOCKED`, thuật toán xếp hạng `High > Medium > Normal > FIFO` và loại trừ trùng lịch. |
| T3 | Services & Worker | `src/services/waitingListService.js`, `timeoutWorker.js`, `appointmentService.js` | Hiện thực nghiệp vụ đăng ký/hủy chờ, kiểm tra quyền sở hữu `patient_id`, cấu hình động qua `process.env` (`WAITLIST_CUTOFF_MINUTES`, `OFFER_TIMEOUT_MINUTES`, `MAX_TIMEOUT_COUNT`), gắn hook hủy lịch và Worker quét timeout 30s. |
| T4 | Routes | `src/routes/waitingList.routes.js`, `proposals.routes.js`, `server.js` | Mở 9 REST API endpoints mới cho Patient và Staff; tích hợp `startTimeoutWorker()` và `stopTimeoutWorker()` khi shutdown. |
| T5 | Tests | `tests/waitlist.test.js` | Viết bộ kiểm thử tích hợp cho các kịch bản: chặn đăng ký khi còn slot, đăng ký/xem/hủy & chống IDOR, auto-matching ưu tiên + FIFO, timeout worker và manual override. |
