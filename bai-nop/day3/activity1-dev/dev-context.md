# Development Context — Waiting List Management

> **Dự án:** MedBook  
> **Giai đoạn:** Buổi 3 — Activity 1 (Bước 2: Build Development Context)  
> **Mục đích:** Cung cấp ngữ cảnh cô đọng, chính xác tuyệt đối để AI/Developer viết code không sai lệch Business Rules và Kiến trúc.  

---

## 1. Tech Stack & Ràng buộc Bắt buộc
* **Runtime:** Node.js 20, Express 4, PostgreSQL 16 (`pg` thuần, **không** ORM, **không** thêm package ngoài).
* **Kiến trúc:** `Route` (HTTP) $\rightarrow$ `Service` (Business Logic & DB Transaction) $\rightarrow$ `Repository` (SQL thuần tham số hóa `$1, $2`).
* **An toàn đồng thời:** Dùng `BEGIN ... COMMIT` + `SELECT ... FOR UPDATE` trên `slots` và `slot_offers`.
* **Bảo mật:** Kiểm tra quyền sở hữu `patient_id` tại tầng Service (`req.user.patient_id`). Thông báo lỗi tiếng Việt ngắn gọn, không lộ SQL.

---

## 2. Database Schema Mới & Mở rộng
1. **`slots` (Extend):** `status IN ('available', 'booked', 'reserved')`.
2. **`waiting_list` (New):** `id, patient_id, doctor_id (nullable), specialization_id, preferred_date, priority ('High'|'Medium'|'Normal'), status ('waiting'|'offered'|'fulfilled'|'cancelled'|'inactive'), timeout_count, created_at`.
3. **`slot_offers` (New):** `id, slot_id, waiting_list_id, patient_id, status ('pending'|'accepted'|'rejected'|'expired'|'overridden'), expires_at, created_at` + Unique Index `one_pending_offer_per_slot`.
4. **`waiting_list_audit_logs` (New):** `id, waiting_list_id, action, performed_by_user_id, old_value, new_value, reason, created_at`.

---

## 3. Business Rules Cốt lõi Cần Hiện Thực
* **BR-WL-01 & 02 (Cut-off 30 phút):** Slot chuyển `available` và cách giờ khám $\ge$ `WAITLIST_CUTOFF_MINUTES` (mặc định `30`) $\rightarrow$ tự động quét hàng chờ. Dưới ngưỡng này $\rightarrow$ giữ `available` cho Staff xử lý thủ công.
* **BR-WL-03 (Xếp hạng):** `High > Medium > Normal`, sau đó `created_at ASC` (FIFO). Khớp `doctor_id` hoặc `doctor_id IS NULL` cùng `specialization_id`.
* **BR-WL-04 & 05 (Timeout 15 phút):** Tạo offer với `expires_at = NOW() + OFFER_TIMEOUT_MINUTES` (mặc định `15` phút). Từ chối hoặc hết hạn $\rightarrow$ chuyển người kế tiếp. Quá hạn $\ge$ `MAX_TIMEOUT_COUNT` (mặc định `2` lần liên tiếp) $\rightarrow$ `waiting_list.status = 'inactive'`.
* **BR-WL-06 (Chống trùng lịch):** Không mời bệnh nhân đang có lịch `booked`/`confirmed` trùng khung giờ của slot.
* **BR-WL-07 (Manual Override):** Staff gán trực tiếp slot cho bệnh nhân chỉ định, hủy offer `pending` hiện tại thành `overridden`.

---

## 4. Danh sách API Mới Cần Triển khai
* **Patient:** `POST /api/waiting-list`, `GET /api/waiting-list/my`, `DELETE /api/waiting-list/:id`, `GET /api/proposals/my`, `POST /api/proposals/:id/accept`, `POST /api/proposals/:id/reject`.
* **Staff:** `GET /api/waiting-list`, `PATCH /api/waiting-list/:id/priority`, `POST /api/waiting-list/manual-override`.
