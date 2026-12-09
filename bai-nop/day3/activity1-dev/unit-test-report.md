# Unit & Integration Test Report

> **Dự án:** MedBook  
> **Giai đoạn:** Buổi 3 — Activity 1 (Bước 4: Test)  
> **Lệnh chạy:** `node --test --test-concurrency=1 tests/*.test.js`  

## Kết quả Tổng quan
- **Tổng số test:** 19 (14 test nền cũ `tests/api.test.js` + 5 test mới `tests/waitlist.test.js`)
- **Pass:** **19/19 (100% Pass, 0 Fail)**

## Chi tiết Các Ca Kiểm thử Mới (`tests/waitlist.test.js`)
| Test ID | Mô tả kịch bản | Trạng thái |
| :--- | :--- | :---: |
| **WL-01** | Chặn bệnh nhân đăng ký chờ khi vẫn còn slot `available` | ✅ Pass |
| **WL-02** | Đăng ký chờ thành công khi hết slot, xem & hủy yêu cầu, chặn IDOR từ người khác | ✅ Pass |
| **WL-03** | Tự động khớp ứng viên ưu tiên `High` trước `Normal`, từ chối & chấp nhận | ✅ Pass |
| **WL-04** | Chặn chấp nhận offer quá hạn 15p & Worker chuyển tiếp người kế tiếp | ✅ Pass |
| **WL-05** | Staff Manual Override gán slot trực tiếp và ghi đè offer `pending` | ✅ Pass |
