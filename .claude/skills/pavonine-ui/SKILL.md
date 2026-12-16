---
name: pavonine-ui
description: Quy ước giao diện chung của dự án Pavonine Assembly. Dùng cho MỌI việc dựng, làm lại, sửa hay soi giao diện trong dự án này — trang, modal, bảng, form, dashboard, báo cáo sản lượng, điểm danh, Excel xuất ra — để mọi màn đồng nhất. Kích hoạt khi nhắc "giao diện", "UI", "UX", "thiết kế", "làm đẹp", "màu", "dashboard", "modal", "bảng", "form", "dark mode", "responsive", hoặc "pavonine-ui".
---

# Pavonine UI

Skill lớp dự án: gom quy ước riêng của Pavonine Assembly rồi giao phần thiết kế cho `evon:ui-ux`.

## Thứ tự làm

1. **Đọc `DESIGN.md` ở gốc dự án.** Đó là nguồn quyết định duy nhất: token, phong cách,
   dark mode, component dùng lại, quy ước theo khu vực. Nó thắng mặc định của mọi skill khác.
2. **Gọi skill `evon:ui-ux`** (Skill tool, `skill: "evon:ui-ux"`) và đi đúng lối của nó
   (mặc định brief → wireframe → dựng; "dựng luôn" thì bỏ wireframe; "xem giúp" thì soi).
   Plugin `evon@evondevkit` được khai báo trong `.claude/settings.json` của dự án; chưa có thì
   báo người dùng chạy `/plugin install evon@evondevkit`, rồi vẫn làm tiếp theo `DESIGN.md`.
3. **Áp các luật cứng dưới đây** — chúng không đổi theo đề.
4. **Kiểm rồi mới giao** (mục cuối).

## Luật cứng của dự án

- Màu, bo góc, bóng: chỉ lấy biến trong `src/styles/tokens.css` (`--app-*`, `--brand-*`,
  `--ink-*`, `--table-*`, `--radius-*`, `--shadow-*`) hoặc class Tailwind tương ứng (`brand`, `ink`).
  Màu mới chỉ khi gắn với dữ liệu và chưa có biến; ghi lại vào `DESIGN.md`.
- Mặc định flat + Sắc Neutral. Chỉ đổi Sắc (Tinted / Vivid) khi người dùng xin rõ, và chỉ cho màn đó.
- Mọi màn chạy được ở `html.dark`. Bảng có style riêng → loại trừ khỏi override bảng tối chung
  trong `index.css`.
- Nhãn qua i18n: thêm khoá vào **cả** `src/config/locales/vi.js` và `ko.js`.
- Dùng lại component trong `src/components/ui` (bảng trong `DESIGN.md`); không dựng modal,
  toast, phân trang, ô tìm kiếm thứ hai.
- Icon: `react-icons/lu` trước. Biểu đồ: `recharts`. Không cài thư viện UI mới khi chưa hỏi.
- Báo cáo sản lượng: khác biệt giữa các mã (S90D / S95H / R9J…) đi qua cờ config, không rẽ nhánh
  theo tên mã trong component. Excel nhập liệu của mỗi báo cáo giữ đúng mẫu của báo cáo đó.
- Không tự thêm khối ngoài đề; không đụng logic dữ liệu / Firebase khi việc chỉ là giao diện.

## Kiểm trước khi giao

- `npx vitest run` xanh, `npx vite build` thành công.
- Đổi giao diện thì xem bằng mắt: 1600px, 375px, dark mode. Cách nhanh: trang preview tạm qua
  vite + Chrome headless `--screenshot`, xoá file tạm và tắt server sau khi xong.
- Lúc giao, trả lời bằng tiếng Việt: đã dựng gì, mặc định đã chọn, chỗ còn thấy chưa ổn,
  chưa commit nếu người dùng chưa bảo.
