# Defect Report — Waiting List Management

> **Dự án:** MedBook  
> **Giai đoạn:** Buổi 3 — Activity 2 (Bước 3: Defect Analysis)  

## Danh sách Defects Phát hiện

| Defect ID | Mô tả lỗi | Mức độ | Bằng chứng | Đề xuất khắc phục |
| :---: | :--- | :---: | :--- | :--- |
| **DEF-01** | *(Đã đóng - Fixed)* Khi từ chối hoặc quá hạn trên 1 slot, hệ thống chưa loại trừ chính `waiting_list_id` đó cho slot hiện tại nên không chuyển tiếp sang ứng viên thứ 2. | **High** | Đã sửa bằng `NOT EXISTS` trong `findBestCandidateForUpdate` (`waitingListRepository.js`). | **Closed (19/19 Pass)** |
| **DEF-02** | *(Đã đóng - Fixed)* Chưa có giao diện Web (`public/`) cho tính năng Waiting List. | **Medium** | Đã bổ sung UI Patient & Staff trong `public/` và deploy lên Docker (`http://localhost:4300`). | **Closed** |
