import { forwardRef } from "react";
import LoadingSpinner from "./LoadingSpinner";
import { buttonClass } from "./uiClasses";

/**
 * Nút chuẩn của app. Một nút `primary` mỗi vùng; còn lại `secondary` (mặc định) hoặc `ghost`.
 * `danger` chỉ dùng trong hộp xác nhận xoá.
 *
 * - `icon` / `iconEnd`: component icon Lucide (vd `LuSave`), tự cỡ 16px.
 * - `loading`: khoá nút + thay icon bằng spinner; nhãn do nơi gọi đổi ("Lưu" → "Đang lưu…").
 * - Mặc định `type="button"` để không vô tình submit form.
 *
 * @param {{
 *   variant?: "primary" | "secondary" | "success" | "danger" | "dangerSoft" | "ghost",
 *   size?: "md" | "sm",
 *   icon?: import("react").ElementType,
 *   iconEnd?: import("react").ElementType,
 *   loading?: boolean,
 *   block?: boolean,
 * } & import("react").ButtonHTMLAttributes<HTMLButtonElement>} props
 */
const Button = forwardRef(function Button(
  {
    variant = "secondary",
    size = "md",
    icon: Icon,
    iconEnd: IconEnd,
    loading = false,
    block = false,
    type = "button",
    disabled,
    className = "",
    children,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass({ variant, size, block, className })}
      {...rest}
    >
      {loading ? (
        <LoadingSpinner size="xs" className="text-current" aria-label="" />
      ) : Icon ? (
        <Icon aria-hidden />
      ) : null}
      {children}
      {IconEnd && !loading ? <IconEnd aria-hidden /> : null}
    </button>
  );
});

export default Button;
