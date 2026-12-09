# QA Integration Test Plan & Execution Results

> **Dự án:** MedBook  
> **Giai đoạn:** Buổi 3 — Activity 2 (Bước 2: Test Design & Execution)  
> **Lệnh thực thi:** `node --test --test-concurrency=1 tests/*.test.js`  

## Bảng Kết quả Kiểm thử Tích hợp

| Test ID | Nhóm kiểm thử | Kịch bản kiểm thử | Kết quả thực tế | Trạng thái |
| :---: | :--- | :--- | :--- | :---: |
| **REG-01..14** | Regression | Toàn bộ 14 integration tests gốc (`tests/api.test.js`) | 14/14 pass, không có lỗi hồi quy | ✅ Pass |
| **QA-WL-01** | Validation | Chặn đăng ký chờ khi vẫn còn slot `available` | Trả về HTTP 400 với thông báo tiếng Việt | ✅ Pass |
| **QA-WL-02** | Security (IDOR) | Đăng ký chờ, xem, tự hủy và chặn người khác hủy hộ | Chủ sở hữu hủy `200`, người khác bị chặn `403` | ✅ Pass |
| **QA-WL-03** | Auto-Matching | Hủy lịch kích hoạt mời ứng viên `High` trước `Normal`, từ chối & chuyển tiếp | Đúng thứ tự ưu tiên, chuyển tiếp và chốt lịch `booked` | ✅ Pass |
| **QA-WL-04** | Timeout Worker | Chặn accept muộn (409) & Worker chuyển tiếp người sau | Chặn accept muộn `409`, Worker chuyển tiếp thành công | ✅ Pass |
| **QA-WL-05** | Manual Override | Staff gán trực tiếp slot và ghi đè offer `pending` | Tạo lịch `201`, trạng thái `booked` | ✅ Pass |
