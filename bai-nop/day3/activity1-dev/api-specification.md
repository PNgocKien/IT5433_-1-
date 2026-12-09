# API Specification — Waiting List & Proposals (New APIs)

> **Prefix:** `/api`  
> **Xác thực:** Header `X-Demo-User-Id` (`demoAuth` + `requireRole`)  

## 1. Patient Endpoints
| Method | Endpoint | Mô tả | Request Body / Query | Response |
| :---: | :--- | :--- | :--- | :--- |
| `POST` | `/api/waiting-list` | Đăng ký vào danh sách chờ | `{ doctorId?, specializationId, preferredDate }` | `201 { waitingList }` |
| `GET` | `/api/waiting-list/my` | Xem danh sách chờ của tôi | — | `200 { waitingList: [] }` |
| `DELETE` | `/api/waiting-list/:id` | Hủy yêu cầu chờ của tôi | — | `200 { waitingList }` |
| `GET` | `/api/proposals/my` | Xem đề xuất slot đang mở | — | `200 { proposals: [] }` |
| `POST` | `/api/proposals/:id/accept` | Đồng ý nhận slot đề xuất | — | `200 { appointment }` |
| `POST` | `/api/proposals/:id/reject` | Từ chối slot đề xuất | — | `200 { rejected: true }` |

## 2. Staff Endpoints
| Method | Endpoint | Mô tả | Request Body / Query | Response |
| :---: | :--- | :--- | :--- | :--- |
| `GET` | `/api/waiting-list` | Xem & lọc danh sách chờ | `?date=&specializationId=&doctorId=&status=` | `200 { waitingList: [] }` |
| `PATCH` | `/api/waiting-list/:id/priority` | Gán mức ưu tiên y tế | `{ priority: 'High'|'Medium'|'Normal', reason? }` | `200 { waitingList }` |
| `POST` | `/api/waiting-list/manual-override` | Can thiệp gán slot trực tiếp | `{ slotId, patientId, reason? }` | `201 { appointment }` |
