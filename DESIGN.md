# DESIGN.md — Pavonine Assembly

Quyết định giao diện chung của cả dự án. Skill `evon:ui-ux` đọc file này đầu tiên (tầng 0):
những gì ghi ở đây thắng mặc định của skill. Đổi quyết định nào thì sửa ngay tại đây.

## Sản phẩm

- App nội bộ nhà máy: sản xuất (báo cáo sản lượng S90D / S95H / R9J, lỗi MC, kho), nhân sự
  (điểm danh, phép năm), dashboard. Người dùng: quản lý chuyền, HR, văn phòng — **người trẻ
  20–35, năng động**, ngồi bảng cả ngày, cả trên điện thoại (Capacitor Android / iOS).
- Gu đã chốt (12/2026): **hiện đại, tinh tế, tối giản**.
- Ngôn ngữ UI: **tiếng Việt** (mặc định) và **tiếng Hàn**. Mọi nhãn qua i18n, không viết cứng.

## Stack

- React 18 + Vite 6, Tailwind 3 (`darkMode: "class"`), CSS thuần theo từng feature.
- Firebase Realtime Database. Vitest cho test.
- Icon: `react-icons`, ưu tiên bộ **Lucide** (`react-icons/lu`).
- Biểu đồ: `recharts` (đã có, không cài thêm thư viện chart).
- Excel: `exceljs` (bảng tổng hợp có định dạng), `@e965/xlsx` (nhập / xuất dữ liệu thô).

## Token

- Nguồn duy nhất: `src/styles/tokens.css`; Tailwind đọc cùng bộ qua `tailwind.config.js`
  (`brand`, `ink`…).
- Màu thương hiệu: xanh dương logo `--brand-600 #1d64b5` (dark: `--app-primary #4b93dc`).
- Dùng biến `--app-*` (page-bg, surface, surface-2, text, text-muted, border, primary…),
  `--table-*`, `--radius-sm/md/lg` (6 / 8 / 12px), `--shadow-*`. Không tự chọn mã màu khi đã có biến.
- Màu trạng thái: `--success-*`, `--warning-*`, `--danger-*`, `--info-*` — chỉ cho trạng thái.

## Khung app (chốt 12/2026)

- Mọi trang đăng nhập (kể cả `/`) nằm trong `ProductionPageShell` → `ProductionSidebarShell`.
  Menu lấy từ `PRODUCTION_SIDEBAR_SECTIONS` (`productionSidebarConfig.js`); thêm trang thì thêm
  path vào `PRODUCTION_LAYOUT_PATHS` + một mục ở đó; icon sidebar ở `ITEM_ICONS`
  (`ProductionSidebarShell.jsx`), icon kết quả ô tìm trang ở `appShell/appNavIcons.js`.
- Sidebar giữ **bản nhiều màu cũ** theo yêu cầu người dùng (12/2026): icon tô màu theo `tone`,
  đồng hồ, thu gọn còn cột icon và tự mở rộng khi rê chuột (desktop), thanh ngang dưới header
  trên màn < 1024px. CSS ở `features/attendance/attendanceSidebar.css` + `productionSidebar.css`.
- Header 64px (`components/layout/navbar/Navbar.jsx`): ô tìm trang (Ctrl K), VI/KO, sáng/tối,
  avatar + menu tài khoản. Không còn menu thả xuống ngang.
- Header chạy toàn chiều ngang phía trên sidebar; CSS ở `components/layout/appShell/appShell.css`.
  Sidebar kiểu wireframe A (248px, ngăn kéo mobile) đã bỏ — không dựng lại khi chưa được hỏi.
- Báo cáo sản lượng giữ **giao diện nhiều màu** của `s90dProductionReport.css` (người dùng yêu cầu
  giữ màu, 12/2026) — đây là ngoại lệ thứ hai của Sắc Neutral, không làm phẳng lại khi chưa được hỏi.
- Nền rê chung: `--app-hover`.

## Phong cách

- **Mặc định: flat, Sắc Neutral** — nền trung tính, viền mảnh, bóng nhẹ, một màu thương hiệu,
  không gradient, không phát sáng. Bo 6px ô nhập / nút, 8px thẻ, 12px modal.
- **Ngoại lệ đã duyệt:** modal "Thống kê điểm danh theo bộ phận"
  (`src/features/attendance/attendanceStatsDashboard.css`) dùng **Sắc Vivid** theo yêu cầu người dùng.
  Không lan sang màn khác nếu không được yêu cầu.
- **Ngoại lệ đã duyệt:** trang báo cáo sản lượng S90D / S95H / R9J giữ header, tab, thẻ số liệu
  và bảng nhiều màu như cũ (xem mục Khung app).
- Số liệu giữ màu chữ (ink); màu gắn với dữ liệu / trạng thái, không trang trí.

### Quy ước thành phần (chốt 12/2026)

- **Đầu trang:** `h1` 24px semibold (`text-2xl font-semibold tracking-tight`) + một dòng mô tả
  14px muted. Không kicker / eyebrow IN HOA, không emoji trong tiêu đề, không logo lặp lại header.
- **Nhãn, tiêu đề cột, nhãn KPI:** chữ thường câu (sentence case), 12–13px, muted, medium.
  Không `uppercase` + `letter-spacing` (trừ bảng báo cáo sản lượng — ngoại lệ đã duyệt).
- **Số:** font sans + `tabular-nums`. Mono chỉ cho mã (mã khuôn, mã QR, mã code).
- **Nút:** cao 40px (`h-10`), bo 8px, icon Lucide 16px bên trái. Một nút chính `bg-brand-600`
  mỗi vùng; còn lại là nút viền (`border-slate-300 bg-white`). Không nút nhiều màu, không emoji.
  Nút chỉ icon (sửa / xóa trong bảng) 32px, có `aria-label`; xóa hover đỏ.
- **Thẻ / card:** viền 1px `slate-200` (tối `slate-700`), bo 12px, không bóng, không viền màu
  trái/trên trang trí. Thẻ KPI cũng vậy.
- **Ô nhập:** cao 40px, viền `slate-300`, focus viền `brand-500` + ring `brand-500/30`; label nối `htmlFor`.
- **Badge:** bo 6px, `text-xs font-medium`; trung tính `slate-100`, thương hiệu `brand-50 / brand-700`.
- **Trạng thái rỗng:** một câu nói rõ chuyện gì + việc cần làm (vd. "Chưa có dữ liệu. Tải file
  Excel ở cột bên trái để xem biểu đồ."). Không emoji.
- **Trang chủ:** thẻ công cụ = icon (từ `appShell/appNavIcons.js`) + tên + mô tả; badge trạng thái
  chỉ hiện khi khác "đang hoạt động".
- **`/performance`:** bảng màu `--perf-*` khai báo trong `performanceChart.css` (sáng ở `:root`,
  tối ở `html.dark`); `PERF_THEME` trong JS trỏ tới các biến này — không hard-code hex.

## Dark mode

- Có. Bật bằng class `html.dark`. Mọi màn mới phải đọc được ở cả hai chế độ.
- `index.css` có override bảng tối chung; bảng có style riêng thì loại trừ bằng
  `table:not(.ten-class)` như `.adr-table`, `.asd-board__table`.

## Component dùng lại (không dựng bản thứ hai)

| Cần | Dùng |
| --- | --- |
| Modal / hộp thoại | `src/components/ui/UnifiedModal.jsx` (xem `UnifiedModal.README.md`) |
| Thông báo nổi | `src/components/ui/toast.js` + `ToastViewport.jsx` |
| Thông báo trong trang | `AlertMessage.jsx` |
| Ô tìm kiếm | `DebouncedSearchInput.jsx` / `HrDebouncedSearchField.jsx` |
| Phân trang bảng | `HrTablePagination.jsx` |
| Đang tải | `LoadingBlock.jsx`, `LoadingSpinner.jsx` |
| Nút xuất Excel | `ExportExcelButton.jsx` |

## Quy ước theo khu vực

- **Báo cáo sản lượng** (`src/features/dashboard/productionReport`, `s90d/`): mỗi mã hàng là một
  config trong `productionReportConfigs.js` + `s90dManualEntryReportConfig.js`. Không viết nhánh
  `if (S90D)` trong component — thêm cờ vào config (VD `excelTypeColumn`,
  `entryCodeSlotDisplayOrder`). Excel nhập liệu mỗi báo cáo giữ đúng mẫu của mình.
- **Nhân sự / điểm danh** (`src/features/attendance`): state modal ở
  `useAttendanceListUiState.js`; màu từng loại ghi nhận lấy từ
  `getAttendanceComboBarFillForMetricKey`, không đặt màu mới cho cùng một loại.

## Kiểm trước khi giao

- `npx vitest run` xanh và `npx vite build` thành công.
- Xem bằng mắt ở 1600px, 375px và dark mode khi đổi giao diện.
