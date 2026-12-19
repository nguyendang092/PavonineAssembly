import { badgeClass } from "./uiClasses";

/**
 * Nhãn trạng thái nhỏ. Luôn có chữ — màu không đứng một mình.
 *
 * @param {{ tone?: "neutral" | "brand" | "success" | "warning" | "danger", icon?: import("react").ElementType, className?: string, children: import("react").ReactNode }} props
 */
export default function Badge({
  tone = "neutral",
  icon: Icon,
  className = "",
  children,
}) {
  return (
    <span className={badgeClass(tone, className)}>
      {Icon ? <Icon aria-hidden /> : null}
      {children}
    </span>
  );
}
