# UnifiedModal — hộp thoại chuẩn

Hộp thoại dùng chung của cả app. Kiểu flat, Sắc Neutral (xem `DESIGN.md` và skill `pavonine-ui`):
header nền trung tính, màu chỉ nằm ở ô icon Lucide theo `variant`, bo 12px, nút chân modal là `Button`.
Đóng bằng nút X, bấm nền tối hoặc phím Esc.

Cần hỏi "Có chắc không?" thì **không** dựng modal riêng: dùng `confirmDialog()` (bên dưới).

## Props

| Prop              | Kiểu                                           | Mặc định                        | Ghi chú                                                      |
| ----------------- | ---------------------------------------------- | ------------------------------- | ------------------------------------------------------------ |
| `isOpen`          | `boolean`                                      | —                               | Bắt buộc                                                     |
| `onClose`         | `() => void`                                   | —                               | Nút X, nền tối, Esc                                          |
| `variant`         | `"info" \| "success" \| "warning" \| "danger"` | `"info"`                        | Chỉ đổi màu ô icon; `primary` trong `danger` tự thành nút đỏ |
| `title`           | `ReactNode`                                    | —                               | Gắn `aria-labelledby`                                        |
| `message`         | `ReactNode`                                    | —                               | Đoạn chữ ngắn dưới tiêu đề                                   |
| `children`        | `ReactNode`                                    | —                               | Nội dung tuỳ ý (form, bảng…)                                 |
| `actions`         | `Action[]`                                     | `[]`                            | Nút chân modal, thứ tự trái → phải                           |
| `size`            | `"sm" \| "md" \| "lg" \| "xl" \| "2xl"`        | `"lg"`                          | `max-w-md` → `max-w-7xl`                                     |
| `showCloseButton` | `boolean`                                      | `true`                          |                                                              |
| `icon`            | Lucide component                               | theo variant                    | Không truyền emoji (chuỗi bị bỏ qua)                         |
| `footerStart`     | `ReactNode`                                    | —                               | Nội dung bên trái chân modal                                 |
| `zIndex`          | `string`                                       | `var(--z-modal-backdrop, 1200)` | Hộp thoại chồng lên modal khác: `var(--z-confirm, 1300)`     |

`Action`: `{ label, onClick?, variant?: "primary" | "secondary" | "danger", disabled?, loading?, icon? }`.
Mỗi modal tối đa **một** nút `primary`. `loading` hiện `LoadingSpinner size="xs"` trong nút và khoá nút.

## Ví dụ

```jsx
import { LuSave } from "react-icons/lu";
import UnifiedModal from "@/components/ui/UnifiedModal";

<UnifiedModal
  isOpen={open}
  onClose={() => setOpen(false)}
  title={t("leave.editTitle")}
  size="md"
  actions={[
    {
      label: t("common.cancel"),
      variant: "secondary",
      onClick: () => setOpen(false),
    },
    {
      label: t("common.save"),
      variant: "primary",
      icon: LuSave,
      loading: saving,
      onClick: handleSave,
    },
  ]}
>
  <FormField label={t("leave.reason")} required>
    <Input value={reason} onChange={(e) => setReason(e.target.value)} />
  </FormField>
</UnifiedModal>;
```

## Xác nhận trước khi xoá — `confirmDialog()`

Thay cho `window.confirm / prompt` (bị cấm). `ConfirmDialogHost` đã gắn sẵn trong `main.jsx`.

```js
import { confirmDialog } from "@/components/ui/confirmDialog";

const ok = await confirmDialog({
  title: t("formLibrary.deleteTitle"),
  message: t("formLibrary.deleteConfirm", { name }),
  confirmLabel: t("common.delete"), // mặc định: "Xoá"
  tone: "danger", // mặc định
});
if (!ok) return;

// Việc không hoàn tác được: bắt gõ chữ xác nhận
await confirmDialog({
  title,
  message,
  requireText: "XOA",
  requireTextLabel: t("..."),
});
```

## Lưu ý

- Nhãn đi qua i18n — thêm khoá vào cả `vi.js` và `ko.js`.
- Đang tải nội dung trong modal: `LoadingBlock`, không tự dựng spinner.
- Màn nào cũng phải đọc được ở `html.dark`; modal đã có sẵn cặp `dark:`.
- Vùng ngoại lệ đã duyệt (modal Thống kê điểm danh) giữ kiểu riêng.

## File liên quan

- `UnifiedModal.jsx`, `Button.jsx`, `IconButton.jsx`
- `confirmDialog.js`, `ConfirmDialogHost.jsx`
- `src/styles/tokens.css` (`--z-modal-backdrop`, `--z-confirm`)
