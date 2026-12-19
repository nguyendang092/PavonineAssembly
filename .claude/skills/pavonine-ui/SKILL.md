---
name: pavonine-ui
description: Workflow giao diện bắt buộc của dự án Pavonine Assembly — dùng cho MỌI lần viết hay sửa code có phần nhìn thấy được (trang, modal, bảng, form, nút, loading, toast, thông báo, dashboard, biểu đồ, Excel xuất ra) để mọi màn đồng nhất. Gồm 6 bước cố định, công thức class cho từng thành phần và script tự kiểm. Kích hoạt khi nhắc "giao diện", "UI", "UX", "thiết kế", "làm đẹp", "màu", "nút", "button", "loading", "modal", "bảng", "form", "trang mới", "dashboard", "dark mode", "responsive", "đồng nhất", hoặc "pavonine-ui".
---

# Pavonine UI — workflow giao diện

Mục tiêu: ai sửa giao diện lúc nào cũng ra cùng một kiểu nút, ô nhập, thẻ, bảng, loading,
thông báo. Đi đủ 6 bước, đúng thứ tự. Không bỏ bước vì việc "nhỏ".

Ba nguồn, theo thứ tự ưu tiên:
1. **`DESIGN.md`** (gốc dự án) — quyết định thiết kế đã chốt, thắng mọi thứ khác.
2. **`references/components.md`** (cạnh file này) — công thức class cho từng thành phần.
3. Component dùng chung trong `src/components/ui/` — dùng lại, không dựng bản thứ hai.

## Bước 1 — Xếp loại việc

| Loại | Ví dụ | Đi tiếp |
| --- | --- | --- |
| **Nhỏ** | đổi nút, thêm cột, sửa màu, thêm một ô lọc | bước 2 → 6, không hỏi |
| **Màn mới / làm lại một màn** | trang mới, modal mới, "thiết kế lại phần chi tiết" | gọi skill `evon:ui-ux` (brief → wireframe → chọn), rồi quay lại bước 3–6 của skill này. Người dùng nói "làm luôn" thì bỏ wireframe |
| **Soi / review** | "xem giúp", "chỗ nào chưa ổn" | `evon:ui-ux` chế độ soi; sửa chỉ khi người dùng chọn |

Chưa có plugin `evon` thì báo người dùng chạy `/plugin install evon@evondevkit`, rồi vẫn làm theo skill này.

## Bước 2 — Đọc trước khi viết

1. Đọc `DESIGN.md` (ít nhất các mục: Phong cách, Quy ước thành phần, Đang tải, Component dùng lại,
   khu vực đang sửa).
2. Đọc `references/components.md`, phần của những thành phần sắp dựng.
3. Tìm cái đã có trước khi dựng mới:
   ```bash
   ls src/components/ui
   grep -rl "<TênThànhPhần" src --include=*.jsx | head
   ```
   Màn cùng khu vực đã có kiểu riêng (vd bảng điểm danh) → bám theo màn đó, không đem kiểu khác vào.
4. Chốt nhãn: thêm khoá vào **cả** `src/config/locales/vi.js` và `ko.js`.

## Bước 3 — Dựng theo công thức

Luật cứng (không đổi theo đề):

- **Màu, bo góc, bóng**: chỉ token trong `src/styles/tokens.css` (`--app-*`, `--brand-*`, `--ink-*`,
  `--table-*`, `--radius-*`, `--shadow-*`) hoặc class Tailwind `brand` / `slate` / màu trạng thái.
  Màu mới chỉ khi gắn với dữ liệu → ghi vào `DESIGN.md`.
- **Mặc định flat + Sắc Neutral**: không gradient, không phát sáng, không emoji, không IN HOA giãn chữ.
- **Nút và popup đã có Sắc Vivid nhẹ dùng chung** (nền chuyển nhẹ, bóng cùng màu, thanh màu mép popup):
  chỉ lấy qua `Button` / `buttonClass` / `UnifiedModal` / `ModalHeader` / hàm `modal*` trong `uiClasses.js`.
  Muốn đổi cả app thì sửa `uiClasses.js`, không vá từng màn.
  Đổi Sắc (Tinted / Vivid) chỉ khi người dùng xin rõ, chỉ cho màn đó.
- **Nút**: cao 40px, bo 8px (`rounded-lg`), icon Lucide 16px bên trái, một nút chính mỗi vùng.
- **Thẻ**: bo 12px (`rounded-xl`), viền 1px, không bóng.
- **Đang tải**: `LoadingBlock` cho trang / khối / modal, `LoadingSpinner size="xs"` cho nút.
  Không spinner, skeleton hay chữ "Loading..." tự dựng.
- **Thông báo**: `toast` (kết quả thao tác), `AlertMessage` (trong trang), `UnifiedModal` (hộp thoại,
  xác nhận xoá). Cấm `window.alert / confirm / prompt`.
- **Icon**: `react-icons/lu`. **Biểu đồ**: `recharts`. Không cài thư viện UI mới khi chưa hỏi.
- **Mọi màn chạy được ở `html.dark`** — class sáng nào cũng có cặp `dark:`.
- **Đủ trạng thái**: đang tải, rỗng, lỗi, không quyền / khoá (disabled), dữ liệu dài (tên 4–5 chữ,
  số hàng triệu), 375px.
- **Không tự thêm khối ngoài đề; không đụng logic dữ liệu / Firebase** khi việc chỉ là giao diện.
- Báo cáo sản lượng: khác biệt giữa các mã (S90D / S95H / R9J…) đi qua cờ config, không rẽ nhánh theo
  tên mã trong component. Excel nhập liệu của mỗi báo cáo giữ đúng mẫu của báo cáo đó.
- Vùng ngoại lệ đã duyệt (trang chủ, modal Thống kê điểm danh, báo cáo sản lượng): giữ nguyên kiểu của
  vùng đó, không "sửa cho đúng luật".

Khi ghi file trong lúc người dùng đang chạy `npm run dev`: ghi ra file tạm rồi đổi tên (atomic), để
Vite không nạp file đang ghi dở.

## Bước 4 — Tự kiểm bằng script

```bash
node .claude/skills/pavonine-ui/scripts/ui-check.mjs
```

Script chỉ soi **dòng vừa thêm** (so với HEAD) và file mới:
- **LỖI** (phải sửa): khoá dịch mới thiếu ở `vi.js` hoặc `ko.js`; `window.alert/confirm/prompt`.
- **CẢNH BÁO** (sửa, hoặc nêu lý do khi giao): mã màu cứng, spinner tự dựng, gradient, emoji,
  IN HOA giãn chữ, icon ngoài Lucide. Vùng ngoại lệ đã duyệt được bỏ qua.

`--all` để xem nợ cũ của cả `src/` (không chặn). Chỉ sửa nợ cũ khi người dùng yêu cầu.

## Bước 5 — Kiểm chạy được và nhìn bằng mắt

```bash
npx eslint src && npm run typecheck && npx vitest run && npm run check:circular
npx vite build --outDir <thư mục tạm>   # không ghi đè dist/
```

Xem bằng mắt mọi màn đã đổi ở **1600px, 375px và dark mode**: Playwright / Chrome headless chụp
màn trên server dev. Server do mình bật (cổng riêng, vd 5320) thì tắt sau khi xong; không bao giờ
tắt server của người dùng (5173). Ảnh và script tạm để trong scratchpad, không để trong repo.

## Bước 6 — Ghi lại và giao

- Quyết định mới cho cả dự án (màu dữ liệu mới, ngoại lệ mới, component dùng chung mới) → ghi
  `DESIGN.md`; công thức thành phần mới → thêm vào `references/components.md`.
- Trả lời bằng **tiếng Việt**, theo mẫu:
  1. Đã dựng / sửa gì (theo thứ người dùng nhìn thấy, không theo tên file).
  2. Mặc định đã tự chọn thay người dùng — mỗi cái một dòng, "muốn khác thì nói".
  3. Kết quả kiểm: ui-check, lint, typecheck, test, build, đã xem ở 1600 / 375 / dark.
  4. Chỗ còn chưa ổn hoặc cảnh báo còn giữ (kèm lý do).
  5. Chưa commit (trừ khi người dùng bảo commit).
