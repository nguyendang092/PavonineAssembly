# DESIGN.md — Pavonine Assembly

Quyết định giao diện chung của cả dự án. Skill `evon:ui-ux` đọc file này đầu tiên (tầng 0):
những gì ghi ở đây thắng mặc định của skill. Đổi quyết định nào thì sửa ngay tại đây.
Cách làm từng bước + công thức class (nút, ô nhập, thẻ, bảng, loading…) + script tự kiểm:
skill `pavonine-ui` (`.claude/skills/pavonine-ui/`).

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

- Mọi trang đăng nhập (kể cả `/`) nằm trong `AppPageShell` → `AppSidebar`.
  Menu lấy từ `APP_NAV_SECTIONS` (`navConfig.js`); thêm trang thì thêm
  path vào `APP_LAYOUT_PATHS` + một mục ở đó; icon sidebar ở `ITEM_ICONS`
  (`AppSidebar.jsx`), icon kết quả ô tìm trang ở `appShell/appNavIcons.js`.
- Sidebar giữ **bản nhiều màu cũ** theo yêu cầu người dùng (12/2026): icon tô màu theo `tone` **của nhóm**
  (mọi mục trong một nhóm cùng một màu, 19/12/2026 — không đặt màu riêng cho từng mục),
  đồng hồ, thu gọn còn cột icon và tự mở rộng khi rê chuột (desktop), thanh ngang dưới header
  trên màn < 1024px. CSS ở `components/layout/sidebar/sidebar.css` + `appSidebar.css`.
- Sidebar **dạng kính** theo yêu cầu người dùng (25/12/2026) — ngoại lệ phong cách glass, chỉ cho
  sidebar: nền navy trong mờ (`--att-sb-glass-alpha`) + `backdrop-filter: blur(10px)` (không saturate, bóng ngoài gọn — 12/2026 giảm cho đỡ giật), viền sáng mảnh,
  vệt sáng tĩnh phía trên; desktop là khung nổi cách mép 0.5rem (`--att-sb-gutter`), bo 16px. Máy không
  hỗ trợ blur → navy đặc. Chuyển động: chỉ animate `width` (`--att-sb-dur` 180ms, `--att-sb-ease`),
  trễ 40ms khi mở, chữ hiện sau ~40–60ms; link chỉ tải trước code trang khi chuột dừng 400ms (chỉ bản build, server dev thì không) (tải trước chèn
  CSS → tính lại style toàn trang, không để rơi giữa lúc mở). Không thêm transition cho `box-shadow`.
- Header 64px (`components/layout/appShell/Navbar.jsx`): ô tìm trang (Ctrl K), VI/KO, sáng/tối,
  avatar + menu tài khoản. Không còn menu thả xuống ngang.
- Header chạy toàn chiều ngang phía trên sidebar; CSS ở `components/layout/appShell/appShell.css`.
  Sidebar kiểu wireframe A (248px, ngăn kéo mobile) đã bỏ — không dựng lại khi chưa được hỏi.
- Báo cáo sản lượng giữ **giao diện nhiều màu** của `s90dProductionReport.css` (người dùng yêu cầu
  giữ màu, 12/2026) — đây là ngoại lệ thứ hai của Sắc Neutral, không làm phẳng lại khi chưa được hỏi.
- Nền rê chung: `--app-hover`.

## Phong cách

- **Mặc định: flat, Sắc Neutral** — nền trung tính, viền mảnh, bóng nhẹ, một màu thương hiệu,
  không gradient, không phát sáng. Bo 8px ô nhập / nút, 12px thẻ và modal (xem Quy ước thành phần).
- **Ngoại lệ đã duyệt:** modal "Thống kê điểm danh theo bộ phận"
  (`src/features/attendance/stats/attendanceStatsDashboard.css`) dùng **Sắc Vivid** theo yêu cầu người dùng.
  Không lan sang màn khác nếu không được yêu cầu.
- **Ngoại lệ đã duyệt:** trang báo cáo sản lượng S90D / S95H / R9J giữ header, tab, thẻ số liệu
  và bảng nhiều màu như cũ (xem mục Khung app).
- **Giữ kiểu riêng (vùng nền cố định):** trang Tra cứu phân quyền (`permissionCatalog.css`, luôn nền tối
  kể cả light mode) và dải tiêu đề xuất ảnh của Báo cáo điểm danh ngày (`.adr-head`, nền thương hiệu, chữ trắng)
  — không thay bằng `pageTitleClass` / `fieldClass`, vì các class đó viết cho nền sáng.
- **Nút và popup: Sắc Vivid nhẹ (người dùng yêu cầu, 19/12/2026)** — áp cho cả app qua
  `src/components/ui/uiClasses.js`:
  - Nút có màu (primary / success / danger): nền chuyển nhẹ trên → dưới cùng một sắc, bóng cùng màu
    (`shadow-*/30`), nhích lên 1px khi rê, nhún khi bấm (chỉ khi không tắt chuyển động). Nút viền và
    nút trơn rê thì nhuộm `brand-50`.
  - Popup: nền tối `slate-900/55` + mờ nền, khung bo 16px bóng nổi, bật lên (`animate-popIn`), thanh màu
    4px ở mép trên, đầu popup nhuộm nhạt và ô icon màu đậm theo loại (info / success / warning / danger /
    violet cho nghiệp vụ điểm danh). Thân popup và chân popup vẫn trung tính.
  - Gradient chỉ được viết trong `uiClasses.js`; màn khác gọi hàm ở đó (`buttonClass`, `modalAccentBarClass`,
    `modalHeadTintClass`, `modalIconChipClass`), không tự viết `bg-gradient-*`.
- Số liệu giữ màu chữ (ink); màu gắn với dữ liệu / trạng thái, không trang trí.
- **Cảnh báo `ui-check --all` còn giữ có chủ đích (12/2026):** trang đăng nhập (`auth.css`, hình nền
  trượt có gradient thương hiệu), hoạ tiết lưới / đường kẻ mờ dần (`moldManager.css`,
  `attendanceCompareEmployees.css`), màu nền từng cột tăng ca / phép ở tiêu đề bảng điểm danh
  (`AttendanceTableThead.jsx` — màu nhận diện cột, khớp màu ô dữ liệu), HTML bản in
  (`attendanceListPrint.js`), ký hiệu ✓ ! ✕ trạng thái nhiệt độ (đi kèm màu). Không "sửa cho đúng luật".
- **Menu "Công cụ" thả xuống:** dùng `src/components/ui/ToolsMenu.jsx` (`ToolsMenuHeader`,
  `ToolsMenuSection`, `ToolsMenuCollapsibleSection`, `ToolsMenuItem` với `icon` là component Lucide).

### Quy ước thành phần (chốt 12/2026)

- **Đầu trang:** `h1` 24px semibold (`text-2xl font-semibold tracking-tight`) + một dòng mô tả
  14px muted. Không kicker / eyebrow IN HOA, không emoji trong tiêu đề, không logo lặp lại header.
- **Nhãn, tiêu đề cột, nhãn KPI:** chữ thường câu (sentence case), 12–13px, muted, medium.
  Không `uppercase` + `letter-spacing` (trừ bảng báo cáo sản lượng — ngoại lệ đã duyệt).
- **Số:** font sans + `tabular-nums`. Mono chỉ cho mã (mã khuôn, mã QR, mã code).
- **Nút:** cao 40px (`h-10`), bo 8px, chữ semibold, icon Lucide 16px bên trái. Một nút chính
  (primary xanh, hoặc success xanh lá cho duyệt / xác nhận, danger đỏ cho xoá) mỗi vùng; còn lại là
  nút viền. Luôn dùng `Button` / `buttonClass()`, không tự viết class màu. Không emoji.
  Nút chỉ icon (sửa / xóa trong bảng) 32px, có `aria-label`; xóa hover đỏ.
- **Thẻ / card:** viền 1px `slate-200` (tối `slate-700`), bo 12px, không bóng, không viền màu
  trái/trên trang trí. Thẻ KPI cũng vậy.
- **Ô nhập:** cao 40px, viền `slate-300`, focus viền `brand-500` + ring `brand-500/30`; label nối `htmlFor`.
- **Badge:** bo 6px, `text-xs font-medium`; trung tính `slate-100`, thương hiệu `brand-50 / brand-700`.
- **Trạng thái rỗng:** một câu nói rõ chuyện gì + việc cần làm (vd. "Chưa có dữ liệu. Tải file
  Excel ở cột bên trái để xem biểu đồ."). Không emoji.
- **Trang chủ (`/`, 12/2026):** dashboard sản lượng + lỗi S90D / S95H / R9J
  (`src/features/home/HomeDashboardPage.jsx`). **Ngoại lệ đã duyệt:** nền xanh đêm + thẻ kính,
  thẻ KPI tô màu, luôn tối ở cả chế độ sáng — theo ảnh mẫu người dùng. CSS ở `homeDashboard.css`
  (biến `--hd-*`). Màu mã hàng: S90D `#3b8cf0`, S95H `#10a898`, R9J `#a878f5` (đã kiểm phân biệt
  được trên nền tối, kể cả mù màu) — khai báo ở `HOME_DASHBOARD_PRODUCTS`.
  **Thời tiết** (chip dưới "Xin chào, tên" + lớp canvas đầu trang, `src/features/home/weather/`):
  màu gắn với trạng thái thời tiết, khai báo một chỗ ở `WEATHER_THEMES` (`weatherCodes.js`) và đẩy
  ra qua `--weather-accent` (icon, viền chip, nút bật hiệu ứng) / `--weather-overlay` (lớp phủ
  toàn trang, alpha ≤ 0,26). Accent: nắng `#fbbf24`, đêm quang `#c7d2fe`, mây `#cbd5e1`,
  mưa `#7dd3fc`, giông `#c4b5fd`, sương mù `#e2e8f0`, tuyết `#e0f2fe`. Canvas phủ cả khung nhìn
  (dính theo khi cuộn); khi bật hiệu ứng, thẻ KPI / panel giảm độ mờ kính 14px → 2px
  (`--hd-glass-blur`, class `hd-page--fx`) để thấy hiệu ứng phía sau. Không dùng màu thời tiết cho chữ nội dung.
  **Màn chờ lần tải đầu** (`HomeLoadingScene.jsx`): cùng hình băng chuyền với toàn app, thêm dòng
  trạng thái đổi dần; ghi đè biến `--al-*` cho nền xanh đêm. Chỉ hiện ở lần tải đầu; đổi khoảng
  ngày / tải lại vẫn giữ nội dung cũ.
- **`/performance`:** bảng màu `--perf-*` khai báo trong `performanceChart.css` (sáng ở `:root`,
  tối ở `html.dark`); `PERF_THEME` trong JS trỏ tới các biến này — không hard-code hex.
  **Sắc Tinted (người dùng yêu cầu "màu rõ ràng, đúng kiểu báo cáo", 25/12/2026):** dải tóm tắt báo cáo
  nền `brand-50`, ô số liệu có dải màu mép trên + ô icon nhuộm, đầu bảng nhuộm thương hiệu, cột tuần
  đang nhập nền `brand-600`, vạch tình trạng mép trái ô team. Màu team `--perf-team-1..6` (xanh dương,
  tím, xanh ngọc, hồng, nâu, xám; team thứ 7 trở đi `--perf-team-other`) theo thứ tự team, tránh
  xanh lá / cam / đỏ vì đó là màu tình trạng. `.perf-table` được loại khỏi luật bảng tối chung
  trong `styles/index.css` vì tự lo màu sáng / tối. Không làm phẳng lại khi chưa được hỏi.

## Đang tải (toàn app)

Một kiểu duy nhất: `LoadingBlock` → **lớp phủ toàn màn** (nội dung phía sau tối + mờ 4px), giữa là thẻ
hình `AssemblyLineScene` (băng chuyền chở ba hộp vào thùng carton mặt cười) + chữ + ba chấm. Tại chỗ đặt chỉ
còn khối giữ chỗ (`className`). Nhiều khối cùng lúc chỉ hiện một lớp phủ (`loadingOverlayStore.js`). Không truyền `message` thì hiện "Bạn đợi một chút nhé / Đang tải dữ liệu…".
Không tự dựng spinner hay khung xương mới cho khối / trang; spinner nhỏ trong nút dùng `LoadingSpinner`.
Màu ở `src/components/ui/assemblyLineScene.css`: băng chuyền theo `--app-*` (sáng / `html.dark`), hộp
= màu ba mã hàng (`#3b8cf0`, `#10a898`, `#a878f5`), thùng `#b7834f`, nắp `#9c6b3c`, mặt `#3b2614`,
lấp lánh `#f59e0b` (sáng) / `#fde68a` (tối) — chỉ dùng trong hình này. Vùng có nền riêng ghi đè `--al-*`.

## Dark mode

- Có. Bật bằng class `html.dark`. Mọi màn mới phải đọc được ở cả hai chế độ.
- `index.css` có override bảng tối chung; bảng có style riêng thì loại trừ bằng
  `table:not(.ten-class)` như `.adr-table`, `.asd-board__table`.

## Component dùng lại (không dựng bản thứ hai)

Mọi kiểu nút / ô nhập / thẻ / badge sống ở **một chỗ**: `src/components/ui/uiClasses.js`. Không tự
viết class nút hay ô nhập; thẻ HTML buộc phải dùng (vd `<label>` bọc ô chọn file) thì gọi
`buttonClass()` / `inputClass`. Cách dùng chi tiết: skill `pavonine-ui` → `references/components.md`.

| Cần | Dùng |
| --- | --- |
| Đầu trang | `PageHeader.jsx` |
| Nút | `Button.jsx` (primary / secondary / success / danger / ghost; md 40px / sm 32px; `icon`, `loading`) |
| Nút chỉ icon | `IconButton.jsx` (`label` bắt buộc; neutral / danger) |
| Ô nhập, ô chọn, nhiều dòng | `Input.jsx` (`Input`, `Select`, `Textarea`) + `FormField.jsx` (nhãn, gợi ý, lỗi) |
| Thẻ / khối | `Card.jsx` |
| Nhãn trạng thái | `Badge.jsx` |
| Trạng thái rỗng | `EmptyState.jsx` |
| Xác nhận (xoá…) | `confirmDialog()` (`confirmDialog.js`, vẽ bởi `ConfirmDialogHost.jsx` gắn ở `main.jsx`) — cấm `window.confirm / prompt / alert` |
| Modal / hộp thoại | `src/components/ui/UnifiedModal.jsx` (xem `UnifiedModal.README.md`) |
| Popup tự dựng (nội dung đặc thù) | Khung `modalBackdropClass` + `modalPanel("max-w-…")` + `ModalHeader.jsx` (tiêu đề, icon, `tone`, nút X) + `modalFooterClass` |
| Thông báo nổi | `src/components/ui/toast.js` + `ToastViewport.jsx` |
| Thông báo trong trang | `AlertMessage.jsx` |
| Ô tìm kiếm | `DebouncedSearchInput.jsx` / `HrDebouncedSearchField.jsx` |
| Phân trang bảng | `HrTablePagination.jsx` |
| Menu "Công cụ" thả xuống | `ToolsMenu.jsx` |
| Đang tải | `LoadingBlock.jsx` (lớp phủ toàn màn, hình băng chuyền `AssemblyLineScene`); `LoadingSpinner.jsx` chỉ cho spinner nhỏ trong nút, thanh công cụ |
| Lỗi render | `ErrorBoundary.jsx` — đã gắn ở gốc app, vùng nội dung trong khung sidebar và route ngoài khung; không tự bọc thêm từng trang |
| Đầu trang + thanh công cụ khu nhân sự | `features/attendance/HrPageHeader.jsx` (`HrPageHeader`, `hrToolbarClass`) |

## Quy ước theo khu vực

- **Báo cáo sản lượng** (`src/features/productionReport`, `core/`): mỗi mã hàng là một
  config trong `productionReportConfigs.js` + `s90dManualEntryReportConfig.js`. Không viết nhánh
  `if (S90D)` trong component — thêm cờ vào config (VD `excelTypeColumn`,
  `entryCodeSlotDisplayOrder`). Excel nhập liệu mỗi báo cáo giữ đúng mẫu của mình.
- **Nhân sự / điểm danh** (`src/features/attendance`): state modal ở
  `useAttendanceListUiState.js`; màu từng loại ghi nhận lấy từ
  `getAttendanceComboBarFillForMetricKey`, không đặt màu mới cho cùng một loại.
- **Khu nhân sự một kiểu** (chốt 24/12/2026 — Điểm danh, Thời vụ, Giờ công, Phép năm và popup
  của chúng; không áp cho trang sản xuất):
  - Đầu trang: `HrPageHeader` (tiêu đề `pageTitleCompactClass` + một dòng mô tả, link phụ đặt ở `aside`).
  - Ngay dưới là một thanh `hrToolbarClass`: bên trái ô ngày / năm / tháng / bộ phận (`fieldClass({size:"sm"})`),
    bên phải ô tìm kiếm (`sm:w-64`) rồi nút `ToolsMenuTrigger` "Công cụ" (nút chính duy nhất).
    Xuất Excel, tải lên, tính lại, xoá… nằm trong menu Công cụ, không đặt nút rời trên trang.
  - Bảng: dòng chẵn `--table-row-stripe`, hover `--table-row-hover-strong` (token, có bản dark).
  - Màu nhấn: chỉ `brand`. Đầu popup: `ModalHeader emphasis="solid"` (hoặc `UnifiedModal
    headerEmphasis="solid"`): dải nền brand đặc, chữ trắng, ô icon trắng mờ. Không dùng `violet`,
    `success`, teal, indigo cho khung popup. Ngoại lệ giữ: màu cột dữ liệu tăng ca (sky / indigo /
    fuchsia) trong bảng điểm danh, màu loại phép (PN / ½ PN), màu loại ngày (lễ vàng, nghỉ đỏ,
    nghỉ bù xanh ngọc), và modal Thống kê (Sắc Vivid đã duyệt).
  - Thẻ số liệu trong popup: nền trắng, viền slate mảnh, không bóng, ô icon brand-50, thanh tiến độ
    brand-600 — không nhuộm mỗi thẻ một màu.

## Kiểm trước khi giao

- `npx vitest run` xanh và `npx vite build` thành công.
- Xem bằng mắt ở 1600px, 375px và dark mode khi đổi giao diện.
