import { forwardRef } from "react";
import { iconButtonClass } from "./uiClasses";

/**
 * Nút chỉ có icon (sửa / xoá trong bảng, đóng modal, công cụ nhỏ).
 * `label` bắt buộc — thành `aria-label` và `title` (chú thích khi rê chuột).
 *
 * @param {{
 *   icon: import("react").ElementType,
 *   label: string,
 *   tone?: "neutral" | "danger" | "onDark",
 *   size?: "md" | "lg",
 * } & import("react").ButtonHTMLAttributes<HTMLButtonElement>} props
 */
const IconButton = forwardRef(function IconButton(
  {
    icon: Icon,
    label,
    tone = "neutral",
    size = "md",
    type = "button",
    className = "",
    title,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={title ?? label}
      className={iconButtonClass({ tone, size, className })}
      {...rest}
    >
      <Icon aria-hidden />
    </button>
  );
});

export default IconButton;
