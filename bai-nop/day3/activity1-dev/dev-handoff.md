# Developer Handover to QA (Dev Handoff)

> **Dự án:** MedBook — Tính năng Waiting List Management  
> **Từ:** Development Team (Activity 1) $\rightarrow$ **Đến:** QA Team (Activity 2)  

## 1. Hướng dẫn Chạy & Kiểm thử cho QA
1. Khởi động DB: `docker compose up db -d`
2. Biến môi trường: `DATABASE_URL="postgres://medbook:medbook@localhost:55432/medbook"`
3. Có thể tùy chỉnh tham số test nhanh trong `.env`:
   - `WAITLIST_CUTOFF_MINUTES=30`
   - `OFFER_TIMEOUT_MINUTES=15`
   - `MAX_TIMEOUT_COUNT=2`
4. Chạy test: `node --test --test-concurrency=1 tests/*.test.js`

## 2. Phạm vi Đã Hoàn thành & Lưu ý cho QA
- **Đã xong:** Toàn bộ Database Schema, Repositories, Services, Timeout Worker, 9 REST APIs mới, và 14/14 test cũ vẫn xanh.
- **Lưu ý cần QA kiểm thử kỹ:**
  - Kịch bản `WL-03` và `WL-04` (luồng `proposals` với nhiều bệnh nhân) cần kiểm tra thêm trong môi trường tích hợp.
  - Phần Frontend UI (`public/`) chưa được cập nhật; QA thực hiện kiểm thử API qua Postman/curl/test script.
