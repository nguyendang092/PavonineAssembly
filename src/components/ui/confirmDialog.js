/**
 * Hộp xác nhận dùng chung — thay `window.confirm` / `window.prompt`.
 *
 *   if (!(await confirmDialog({ title, message, confirmLabel, tone: "danger" }))) return;
 *
 * `requireText`: người dùng phải gõ đúng chuỗi này thì nút xác nhận mới bấm được
 * (xoá hàng loạt). Kết quả luôn là boolean: true = xác nhận, false = huỷ / đóng.
 * Giao diện do `ConfirmDialogHost` (gắn một lần ở main.jsx) vẽ.
 */

/**
 * @typedef {{
 *   title?: import("react").ReactNode,
 *   message?: import("react").ReactNode,
 *   confirmLabel?: import("react").ReactNode,
 *   cancelLabel?: import("react").ReactNode,
 *   tone?: "danger" | "primary",
 *   requireText?: string,
 *   requireTextLabel?: import("react").ReactNode,
 * }} ConfirmOptions
 */

let current = null;
const queue = [];
const listeners = new Set();

function emit() {
  listeners.forEach((listener) => listener(current));
}

function showNext() {
  current = queue.shift() ?? null;
  emit();
}

/** @param {(state: (ConfirmOptions & { id: number }) | null) => void} listener */
export function subscribeConfirmDialog(listener) {
  listeners.add(listener);
  listener(current);
  return () => listeners.delete(listener);
}

let seq = 0;

/**
 * @param {ConfirmOptions | string} options — chuỗi = chỉ có nội dung
 * @returns {Promise<boolean>}
 */
export function confirmDialog(options) {
  const opts =
    typeof options === "string" ? { message: options } : (options ?? {});
  return new Promise((resolve) => {
    queue.push({ ...opts, id: ++seq, resolve });
    if (!current) showNext();
  });
}

/** Host gọi khi người dùng chọn. */
export function settleConfirmDialog(id, value) {
  if (!current || current.id !== id) return;
  current.resolve(Boolean(value));
  showNext();
}
