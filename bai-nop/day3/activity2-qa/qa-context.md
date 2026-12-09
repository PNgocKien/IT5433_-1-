# QA Context — Waiting List Management

> **Dự án:** MedBook  
> **Giai đoạn:** Buổi 3 — Activity 2 (Bước 1: Build QA Context)  
> **Vai trò:** Quality Assurance (QA) Team  
> **Đầu vào:** Development Package từ Activity 1 (`bai-nop/day3/activity1-dev/`).  

## 1. Phạm vi Kiểm thử (Test Scope)
* **In-Scope:**
  * 14 integration tests nền cũ (`tests/api.test.js`) — đảm bảo không bị hồi quy (Regression).
  * 9 REST API endpoints mới của Waiting List & Proposals (`api-specification.md`).
  * Các Business Rules cốt lõi: đăng ký chờ khi hết slot, chặn trùng lịch cá nhân, xếp hạng ưu tiên (`High > Medium > Normal > FIFO`), cut-off 30 phút, timeout 15 phút, Manual Override, và kiểm tra quyền sở hữu (IDOR).
* **Out-of-Scope:**
  * Giao diện Frontend (`public/`) chưa được cập nhật trong đợt bàn giao này; QA tập trung kiểm thử API & Database.

## 2. Rủi ro Ưu tiên Kiểm thử
1. **Hồi quy (Regression):** Thay đổi `slots.status` và `appointmentService.cancelAppointment` có làm hỏng 16 API cũ không.
2. **Đồng thời (Concurrency):** Hai bệnh nhân hoặc Staff Manual Override thao tác cùng lúc trên 1 slot.
3. **Timeout & Chuyển tiếp:** Đề xuất quá hạn 15 phút có bị chặn accept muộn và tự động chuyển người kế tiếp không.
4. **Bảo mật (IDOR):** Bệnh nhân A có hủy hoặc xem được đề xuất của Bệnh nhân B không.
