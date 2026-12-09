# Spec: Dynamic Appointment Rescheduling & Waiting List Management

## ADDED Requirements

### Requirement: Đăng ký và quản lý danh sách chờ của Bệnh nhân (US-01, US-04)
Bệnh nhân đã đăng nhập có thể đăng ký vào danh sách chờ khi bác sĩ hoặc chuyên khoa đã hết slot trống, xem danh sách yêu cầu chờ của bản thân và hủy yêu cầu chờ bất cứ lúc nào.

#### Scenario: Đăng ký chờ thành công khi hết slot
- **WHEN** bệnh nhân gửi yêu cầu đăng ký chờ cho Bác sĩ A vào Ngày D khi tất cả slot đều đã `booked` và bệnh nhân không có lịch trùng giờ
- **THEN** hệ thống tạo bản ghi `waiting_list` với `status = 'waiting'`, `priority = 'Normal'`, và trả về HTTP 201

#### Scenario: Từ chối đăng ký khi vẫn còn slot trống hoặc trùng lịch cá nhân
- **WHEN** bệnh nhân đăng ký chờ nhưng vẫn còn slot `available` hoặc bệnh nhân đã có lịch hẹn trùng giờ
- **THEN** hệ thống từ chối yêu cầu với thông báo lỗi tiếng Việt rõ ràng (HTTP 400/409)

#### Scenario: Bệnh nhân xem và hủy yêu cầu chờ của chính mình
- **WHEN** bệnh nhân gọi `GET /api/waiting-list/my` hoặc `DELETE /api/waiting-list/:id`
- **THEN** hệ thống kiểm tra quyền sở hữu `patient_id` ở tầng Service và chỉ cho phép thao tác trên bản ghi của chính bệnh nhân đó

---

### Requirement: Tự động quét hàng chờ và gửi đề xuất 15 phút (US-02, US-10)
Khi một slot chuyển sang `available` và còn cách giờ khám ≥ 30 phút (cut-off time), hệ thống tự động chọn ứng viên phù hợp nhất, tạm khóa slot sang `reserved` và tạo đề xuất có thời hạn 15 phút.

#### Scenario: Tự động chọn ứng viên theo ưu tiên y tế và FIFO
- **WHEN** slot khám trở nên `available` (cách giờ khám ≥ 30 phút)
- **THEN** hệ thống lọc ứng viên đúng bác sĩ (hoặc `doctor_id IS NULL` cùng chuyên khoa), loại trừ người có lịch trùng giờ, sắp xếp theo `High > Medium > Normal` rồi `created_at ASC`, khóa slot sang `reserved` và tạo `slot_offers` với `expires_at = NOW() + 15 minutes`

#### Scenario: Slot trống sát giờ khám (< 30 phút)
- **WHEN** slot khám trở nên `available` khi còn dưới 30 phút tới giờ khám
- **THEN** hệ thống không tạo đề xuất tự động mà giữ trạng thái `available` để nhân viên y tế can thiệp thủ công

---

### Requirement: Phản hồi đề xuất và chuyển tiếp tự động khi Timeout/Từ chối (US-03, US-11)
Bệnh nhân nhận đề xuất có thể bấm Đồng ý hoặc Từ chối trong thời hạn 15 phút. Nếu từ chối hoặc quá hạn, hệ thống tự động chuyển tiếp sang ứng viên kế tiếp.

#### Scenario: Bệnh nhân bấm Đồng ý trong thời hạn 15 phút
- **WHEN** bệnh nhân gọi `POST /api/proposals/:id/accept` khi `status = 'pending'` và `expires_at > NOW()`
- **THEN** trong cùng một DB Transaction (`SELECT ... FOR UPDATE`), hệ thống chuyển `slots.status` sang `'booked'`, tạo `appointments` mới (`status = 'booked'`), cập nhật `slot_offers.status = 'accepted'` và `waiting_list.status = 'fulfilled'`

#### Scenario: Chấp nhận đề xuất sau khi đã hết hạn 15 phút
- **WHEN** bệnh nhân gọi `POST /api/proposals/:id/accept` khi `expires_at <= NOW()`
- **THEN** hệ thống từ chối cập nhật và trả về lỗi thông báo đề xuất đã hết hạn

#### Scenario: Quá hạn 15 phút (Timeout) hoặc Từ chối
- **WHEN** bệnh nhân bấm Từ chối hoặc `timeoutWorker` phát hiện `expires_at < NOW()`
- **THEN** hệ thống cập nhật `slot_offers.status` thành `'rejected'` hoặc `'expired'`, tăng `timeout_count` (nếu `>= 2` thì chuyển `waiting_list.status = 'inactive'`), và tự động tìm ứng viên tiếp theo cho slot

---

### Requirement: Quản lý ưu tiên và Can thiệp thủ công của Nhân viên (US-05, US-06, US-07)
Nhân viên y tế (`staff`) có thể xem danh sách chờ, cập nhật mức độ ưu tiên y tế và can thiệp gán trực tiếp slot cho ca cấp cứu.

#### Scenario: Nhân viên cập nhật mức độ ưu tiên và ghi Audit Log
- **WHEN** nhân viên gọi `PATCH /api/waiting-list/:id/priority` với mức mới (`High`/`Medium`/`Normal`)
- **THEN** hệ thống cập nhật `waiting_list.priority` và ghi lại lịch sử thay đổi vào `waiting_list_audit_logs`

#### Scenario: Nhân viên can thiệp thủ công (Manual Override)
- **WHEN** nhân viên gọi `POST /api/waiting-list/manual-override` cho một slot
- **THEN** trong Transaction có row-lock, hệ thống hủy offer `pending` hiện tại (nếu có, chuyển `overridden`), gán slot sang `booked` và tạo lịch hẹn cho bệnh nhân được chỉ định
