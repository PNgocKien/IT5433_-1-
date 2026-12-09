# AI-Assisted Code Review Report

> **Dự án:** MedBook  
> **Giai đoạn:** Buổi 3 — Activity 1 (Bước 5: Code Review)  
> **Phạm vi rà soát:** `src/db/migrate.js`, `src/repositories/*`, `src/services/waitingListService.js`, `timeoutWorker.js`, `src/routes/*`  

## 1. Đánh giá Tuân thủ 8 Nguyên tắc Bất biến (Constitution)
- **Nguyên tắc I (Không phá hợp đồng cũ):** ✅ Đạt — 16 endpoint cũ và 14 test cũ pass 100%.
- **Nguyên tắc II (Không thêm runtime dependency):** ✅ Đạt — Chỉ dùng `express` và `pg`.
- **Nguyên tắc III & IV (Phân lớp & SQL tham số hóa):** ✅ Đạt — Toàn bộ SQL dùng `$1, $2`, không nối chuỗi.
- **Nguyên tắc V (An toàn đồng thời):** ✅ Đạt — Dùng `BEGIN ... COMMIT` + `SELECT ... FOR UPDATE` / `SKIP LOCKED` và Unique Index `one_pending_offer_per_slot`.
- **Bảo mật (IDOR):** ✅ Đạt — Kiểm tra `patient_id !== req.user.patientId` tại Service layer.

## 2. Vấn đề phát hiện & Đề xuất
1. **Cấu hình động:** Đã tách `WAITLIST_CUTOFF_MINUTES`, `OFFER_TIMEOUT_MINUTES`, `MAX_TIMEOUT_COUNT` ra `process.env`, không hardcode.
2. **Test concurrency:** Cần chạy `node --test --test-concurrency=1` vì các file test cùng gọi `migrateAndSeed({ reset: true })` trên một DB.
3. **Frontend (`public/`):** Chưa bổ sung giao diện Web cho Patient/Staff trong đợt này (chỉ mới hoàn thiện Backend APIs).
