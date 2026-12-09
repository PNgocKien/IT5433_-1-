# SLIDE TRÌNH BÀY WORKSHOP 3
## AI-Driven Software Development & Quality Assurance — MedBook Waiting List

---

## Slide 1: Tổng quan Bài toán & Mục tiêu
* **Tính năng triển khai:** *Dynamic Appointment Rescheduling & Waiting List Management*
* **Vấn đề giải quyết:** Tự động hóa quy trình lấp đầy slot khám bị hủy đột ngột, thay thế việc nhân viên y tế phải gọi điện thủ công cho từng bệnh nhân.
* **Phương pháp áp dụng:** Spec-Driven Development (SDD) với **OpenSpec** + **AI-Ready Specification Package** từ Buổi 2.
* **Ràng buộc bất biến:**
  * Giữ nguyên 16 REST APIs cũ & 14 integration tests cũ luôn pass.
  * Không thêm runtime dependency ngoài `express` và `pg`.
  * Kiến trúc phân lớp: `Route -> Service -> Repository`, SQL thuần tham số hóa, Transaction + Row-lock (`SELECT ... FOR UPDATE`).

---

## Slide 2: Quy trình Triển khai (Activity 1 — Dev)
1. **Plan & Task Decomposition (`task-plan.md`):** Chia nhỏ thành 5 nhóm task (`T1`–`T5`) theo kiến trúc Phương án B (Modular Service + In-Process Timeout Worker).
2. **Build Development Context (`dev-context.md`):** Đưa toàn bộ tham số nghiệp vụ (`WAITLIST_CUTOFF_MINUTES=30`, `OFFER_TIMEOUT_MINUTES=15`, `MAX_TIMEOUT_COUNT=2`) ra biến môi trường, không hardcode.
3. **Implement (`src/`, `public/`, `coding-log.md`):**
   * **Database:** Mở rộng `slots.status` thêm `'reserved'`; tạo 3 bảng mới (`waiting_list`, `slot_offers`, `waiting_list_audit_logs`).
   * **Backend:** 9 REST APIs mới + `waitingListService.js` + `timeoutWorker.js` (quét quá hạn 30s/lần).
   * **Frontend (`public/`):** Nút "Đăng ký chờ", danh sách chờ cá nhân, Banner đề xuất 15 phút (Patient) và bảng thẩm định ưu tiên (Staff).

---

## Slide 3: Kết quả Kiểm thử & Code Review (Activity 1 & 2)
* **Baseline Regression (`tests/api.test.js`):** **14 / 14 tests PASS (100%)** — không phá vỡ bất kỳ chức năng cũ nào.
* **New Feature Tests (`tests/waitlist.test.js`):** **3 / 5 tests PASS** (`WL-01` chặn đăng ký khi còn slot, `WL-02` đăng ký/hủy & chống IDOR, `WL-05` Staff Manual Override).
* **Phát hiện của QA (`defect-report.md`):**
  * `DEF-01` (High): 2 test `WL-03`, `WL-04` fail ở bước lấy `proposals` cho ứng viên thứ 2 khi chạy chuỗi HTTP test.
  * `DEF-02` (Medium): Thiếu giao diện Web (`public/`) $\rightarrow$ **Đã bổ sung hoàn chỉnh và deploy lên Docker (`http://localhost:4300`).**

---

## Slide 4: Bộ Sản phẩm Bàn giao (Deliverables)
* **OpenSpec Artifacts:** `openspec/changes/waiting-list/` (`proposal.md`, `spec.md`, `design.md`, `tasks.md`).
* **Activity 1 — Development Package (`bai-nop/day3/activity1-dev/`):**
  * `task-plan.md`, `dev-context.md`, `coding-log.md`, `unit-test-report.md`, `review-report.md`, `api-specification.md`, `dev-handoff.md`, `quality-gate.md`.
* **Activity 2 — QA Package (`bai-nop/day3/activity2-qa/`):**
  * `qa-context.md`, `qa-test-plan.md`, `defect-report.md`, `qa-signoff.md`.

---

## Slide 5: Bài học Rút ra (Human-AI Collaboration)
1. **Context quyết định chất lượng Code:** Nhờ có bộ Knowledge từ Buổi 2 (`BusinessRules.md`, `04-ArchitectureBlueprint.md`), AI sinh code đúng kiến trúc phân lớp ngay từ đầu, không tự ý cài thêm thư viện ngoài.
2. **AI hỗ trợ nhanh, Con người giữ Quality Gate:** AI viết code, sinh test và rà soát rất nhanh, nhưng con người phải kiểm chứng bằng kết quả chạy thật (`npm test`, Docker) và quyết định trung thực trạng thái Quality Gate (`Conditional Pass` / `Return to Dev`).
