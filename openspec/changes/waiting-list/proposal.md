# Proposal: Dynamic Appointment Rescheduling & Waiting List Management

## Why

Trong các giai đoạn cao điểm, lịch khám tại MedBook thường xuyên thay đổi do bệnh nhân hủy lịch hoặc bệnh viện điều chỉnh kế hoạch. Hiện tại hệ thống chưa có cơ chế tự động xử lý khi một slot khám trở nên trống đột ngột; nhân viên y tế phải rà soát danh sách chờ, gọi điện/nhắn tin thủ công cho từng bệnh nhân và cập nhật lại lịch. Quy trình thủ công này tốn thời gian, dễ sai sót và khiến nhiều khung giờ khám bị bỏ trống lãng phí.

## What Changes

Xây dựng chức năng **Quản lý linh hoạt danh sách chờ (Waiting List) & Tự động điều phối lịch khám** cho MedBook:
- **Bệnh nhân (Patient):** Đăng ký vào danh sách chờ khi hết slot (chọn đích danh bác sĩ hoặc bất kỳ bác sĩ cùng chuyên khoa), xem/hủy yêu cầu chờ, nhận đề xuất slot trống kèm đồng hồ đếm ngược 15 phút, và phản hồi Đồng ý / Từ chối.
- **Nhân viên y tế (Staff):** Xem và lọc danh sách chờ, thẩm định/gán mức độ ưu tiên y tế (`High`, `Medium`, `Normal`), và can thiệp thủ công (Manual Override) cho các ca cấp cứu hoặc slot trống sát giờ (< 30 phút).
- **Hệ thống (Backend & Worker):** Tự động quét hàng chờ khi slot chuyển `available` (cách giờ khám ≥ 30 phút), xếp hạng ứng viên (`High > Medium > Normal > FIFO created_at`), loại trừ người trùng lịch cá nhân, tạm khóa slot (`reserved`), và chạy background worker nội bộ quét đề xuất quá hạn 15 phút để tự động chuyển tiếp người kế tiếp.
- **Database:** Mở rộng `slots.status` thêm `'reserved'`; bổ sung 3 bảng mới (`waiting_list`, `slot_offers`, `waiting_list_audit_logs`).

## Capabilities

### New Capabilities
- `waiting-list`: Quản lý đăng ký danh sách chờ, xếp hạng ưu tiên y tế, tự động đề xuất slot trống với thời hạn 15 phút, xử lý phản hồi/timeout, và quyền can thiệp thủ công của nhân viên y tế.

### Modified Capabilities
- Không thay đổi contract của 16 REST API endpoints hiện có; mở rộng luồng hủy lịch (`appointmentService`) để kích hoạt quét hàng chờ và mở rộng enum trạng thái bảng `slots`.

## Impact

- **Database:** `src/db/migrate.js` (mở rộng `slots`, thêm `waiting_list`, `slot_offers`, `waiting_list_audit_logs`).
- **Backend (`src/`):** Thêm `waitingList.routes.js`, `proposals.routes.js`, `waitingListService.js`, `timeoutWorker.js`, `waitingListRepository.js`, `slotOfferRepository.js`, `auditLogRepository.js`; mở rộng `appointmentService.js` và `slotRepository.js`.
- **Frontend (`public/`):** Bổ sung giao diện đăng ký/quản lý hàng chờ, pop-up đề xuất 15 phút cho Patient và màn hình quản lý/override cho Staff.
- **Tests (`tests/`):** Giữ nguyên 14 integration tests cũ luôn pass; bổ sung `tests/waitlist.test.js`.
- **Ràng buộc:** Tuân thủ 8 nguyên tắc bất biến (Node.js 20, Express 4, `pg` thuần tham số hóa, không thêm runtime dependency, Transaction + Row-lock `SELECT ... FOR UPDATE`).
