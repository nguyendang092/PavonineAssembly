# Thành phần giao diện Pavonine

**Dùng component trước, class sau.** Mọi kiểu nút / ô nhập / thẻ / badge sống ở một chỗ:
`src/components/ui/uiClasses.js`. Component đọc từ đó; chỗ nào buộc dùng thẻ HTML thường (vd
`<label>` bọc `input[type=file]`, thư viện ngoài cấp sẵn nút) thì gọi hàm class — **không tự viết
class nút / ô nhập**. `ui-check.mjs` cảnh báo khi thấy.

Cần thứ chưa có ở đây: mượn component gần nhất; nếu sẽ dùng ở ≥ 2 nơi thì thêm vào
`src/components/ui/` + `uiClasses.js`, ghi vào bảng dưới và `DESIGN.md`.

Màu: chỉ `brand-*`, `slate-*` (= ink), token `--app-*` / `--table-*`, màu trạng thái
`emerald` (đạt) / `amber` (cảnh báo) / `red` (lỗi). Class sáng nào cũng có cặp `dark:`.
Icon: chỉ `react-icons/lu` (Lucide); component tự cỡ 16px.

## Bảng tra nhanh

| Cần | Dùng | Ghi chú |
| --- | --- | --- |
| Đầu trang | `PageHeader` (`title`, `subtitle`, `actions`) | h1 24px + một dòng mô tả |
| Nút | `Button` (`variant` primary / secondary / success / danger / ghost, `size` md 40px / sm 32px, `icon`, `iconEnd`, `loading`, `block`) | Một nút màu (`primary` / `success` / `danger`) mỗi vùng; `danger` chỉ cho xoá. Nút có nền chuyển nhẹ + bóng cùng màu — đã nằm sẵn trong `buttonClass`, không tự viết |
| Nút chỉ icon | `IconButton` (`icon`, `label` bắt buộc, `tone` neutral / danger, `size` md 32px / lg 40px) | `label` thành aria-label + title |
| Class nút cho thẻ khác | `buttonClass({ variant, size, block, className })`, `iconButtonClass({ tone, size })` | vd `<label className={buttonClass(...)}>` |
| Ô nhập / chọn / nhiều dòng | `Input`, `Select`, `Textarea` (từ `Input.jsx`) | cao 40px; class: `inputClass`, `textareaClass` |
| Nhãn + ô + gợi ý / lỗi | `FormField` (`label`, `hint`, `error`, `required`) | tự nối `htmlFor`, `aria-describedby`, `aria-invalid` |
| Ô tìm kiếm | `DebouncedSearchInput` / `HrDebouncedSearchField` | không tự dựng |
| Thẻ / khối | `Card` (`title`, `description`, `actions`, `padding`) | class: `cardClass` |
| Nhãn trạng thái | `Badge` (`tone` neutral / brand / success / warning / danger, `icon`) | class: `badgeClass(tone)` |
| Rỗng / không kết quả | `EmptyState` (`title`, `hint`, `icon`, `action`, `compact`) | một câu vì sao + việc cần làm |
| Đang tải trang / khối / modal | `LoadingBlock` (`className` giữ chỗ, `message`, `subtitle`) | lớp phủ toàn màn hình băng chuyền |
| Đang xử lý trong nút | `Button loading` (hoặc `LoadingSpinner size="xs"`) | nhãn đổi "Lưu" → "Đang lưu…" |
| Báo kết quả thao tác | `toast.success / error / warning / info` | lỗi theo state: `useToastWhen` |
| Thông báo trong trang | `AlertMessage` | |
| Hộp thoại | `UnifiedModal` (`variant`, `title`, `actions`, `size`, `icon` Lucide, `footerStart`) | Esc / nền tối / X để đóng |
| Popup tự dựng | `modalBackdropClass` (nền tối) → `modalPanel("max-w-lg")` (khung) → `ModalHeader` (`title`, `titleId`, `subtitle`, `icon`, `tone` info/success/warning/danger/violet, `onClose`, `actions`) → thân `flex-1 overflow-y-auto px-5 py-4` → `modalFooterClass` | Chỉ khi `UnifiedModal` không đủ (bảng lớn, form dài). Đầu popup tự vẽ thì dùng `modalAccentBarClass` / `modalHeadTintClass` / `modalIconChipClass` — không tự viết `bg-gradient-*` |
| Xác nhận (xoá…) | `await confirmDialog({ message, tone: "danger", confirmLabel, requireText })` | thay `window.confirm/prompt`; `requireText` bắt gõ chữ xác nhận |
| Phân trang bảng | `HrTablePagination` | |
| Lỗi render | `ErrorBoundary` (đã gắn sẵn) | không bọc thêm |

## Ví dụ chuẩn

```jsx
import Button from "@/components/ui/Button";
import IconButton from "@/components/ui/IconButton";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import EmptyState from "@/components/ui/EmptyState";
import { confirmDialog } from "@/components/ui/confirmDialog";
import { toast } from "@/components/ui/toast";
import { LuPlus, LuTrash2 } from "react-icons/lu";

<PageHeader
  title={t("xxx.title")}
  subtitle={t("xxx.subtitle")}
  actions={<Button variant="primary" icon={LuPlus} onClick={onAdd}>{t("xxx.add")}</Button>}
/>

<Card title={t("xxx.formTitle")}>
  <FormField label={t("xxx.name")} error={errors.name} required>
    <Input value={name} onChange={(e) => setName(e.target.value)} />
  </FormField>
  <Button type="submit" variant="primary" loading={saving}>
    {saving ? t("xxx.saving") : t("common.save")}
  </Button>
</Card>

<IconButton icon={LuTrash2} tone="danger" label={t("common.delete")} onClick={async () => {
  if (!(await confirmDialog({ message: t("xxx.deleteConfirm"), tone: "danger" }))) return;
  await remove();
  toast.success(t("xxx.deleted"));
}} />

{rows.length === 0 ? <EmptyState title={t("xxx.emptyTitle")} hint={t("xxx.emptyHint")} /> : null}
```

## Bảng dữ liệu (chưa có component — dùng quy ước)

- Khung: `overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700`.
- Đầu bảng: nền `var(--table-head-bg)`, chữ `var(--table-head-text)`, `text-xs font-medium`,
  chữ thường câu, `sticky top-0` khi cuộn.
- Dòng: viền `var(--table-border)`, rê chuột `var(--table-row-hover)`; số căn phải + `tabular-nums`.
- Cột thao tác: `IconButton` (sửa `LuPencil`, xoá `LuTrash2` tone danger).
- Danh sách dài (>200 dòng): ảo hoá có sẵn (`hr-table-virtual-scroll`). Phân trang: `HrTablePagination`.
- Bảng có màu riêng → thêm `:not(.ten-bang)` vào override bảng tối trong `src/styles/index.css`.

## Responsive, dark mode, truy cập

- Kiểm ở 375px: không cuộn ngang cả trang; bảng rộng cuộn trong khung riêng.
- Vùng bấm trên mobile ≥ 32px (nút chuẩn 40px). Focus nhìn thấy được (component có sẵn).
- `prefers-reduced-motion`: tắt chuyển động trang trí (`motion-safe:`).
- Mọi chữ qua `t()`; khoá thêm vào **cả** `vi.js` và `ko.js` (tiếng Hàn thường dài hơn — chừa chỗ).

## Vùng ngoại lệ đã duyệt (không "sửa cho đúng luật")

- Trang chủ `/`: nền xanh đêm + thẻ kính, luôn tối (`homeDashboard.css`, biến `--hd-*`).
- Modal Thống kê điểm danh theo bộ phận: Sắc Vivid (`attendanceStatsDashboard.css`).
- Báo cáo sản lượng S90D / S95H / R9J: giao diện nhiều màu của `s90dProductionReport.css`.
