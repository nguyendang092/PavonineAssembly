// Component: UnifiedModal — hộp thoại chuẩn của toàn app (DESIGN.md → Component dùng lại).
import { useEffect, useId } from "react";
import {
  LuCircleAlert,
  LuCircleCheck,
  LuInfo,
  LuTriangleAlert,
} from "react-icons/lu";
import Button from "./Button";
import ModalHeader from "./ModalHeader";
import { cx, modalBackdropClass, modalPanelClass } from "./uiClasses";

const VARIANT_ICONS = {
  info: LuInfo,
  success: LuCircleCheck,
  warning: LuTriangleAlert,
  danger: LuCircleAlert,
};

const SIZES = {
  sm: "max-w-md",
  md: "max-w-2xl",
  lg: "max-w-4xl",
  xl: "max-w-5xl",
  "2xl": "max-w-7xl",
};

/**
 * Hộp thoại chuẩn.
 *
 * @param {object} props
 * @param {boolean} props.isOpen
 * @param {() => void} [props.onClose] — bấm nền tối, nút X hoặc phím Esc
 * @param {"info" | "warning" | "success" | "danger"} [props.variant]
 * @param {import("react").ReactNode} props.title
 * @param {import("react").ReactNode} [props.message]
 * @param {import("react").ReactNode} [props.children]
 * @param {{ label: import("react").ReactNode, onClick?: () => void, variant?: "primary" | "secondary" | "success" | "danger", disabled?: boolean, loading?: boolean, icon?: import("react").ElementType }[]} [props.actions]
 *   Nút chân modal. `primary` trong modal `danger` tự thành nút đỏ.
 * @param {"sm" | "md" | "lg" | "xl" | "2xl"} [props.size]
 * @param {boolean} [props.showCloseButton]
 * @param {import("react").ElementType} [props.icon] — icon Lucide thay icon mặc định theo variant
 * @param {import("react").ReactNode} [props.footerStart] — nội dung bên trái chân modal
 * @param {string} [props.zIndex] — lớp chồng; mặc định `var(--z-modal-backdrop)`
 * @param {import("react").ReactNode} [props.subtitle] — dòng phụ dưới tiêu đề
 * @param {"soft" | "solid"} [props.headerEmphasis] — xem `ModalHeader` `emphasis`
 */
const UnifiedModal = ({
  isOpen,
  onClose,
  variant = "info",
  title,
  message,
  children,
  actions = [],
  size = "lg",
  showCloseButton = true,
  icon,
  footerStart,
  zIndex = "var(--z-modal-backdrop, 1200)",
  subtitle,
  headerEmphasis = "soft",
}) => {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape" && onClose) onClose();
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const tone = VARIANT_ICONS[variant] ? variant : "info";
  // Emoji cũ (chuỗi) không còn dùng — chỉ nhận component icon.
  const Icon =
    typeof icon === "function" || typeof icon === "object"
      ? icon
      : VARIANT_ICONS[tone];

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && onClose) onClose();
  };

  return (
    <div
      className={modalBackdropClass}
      style={{ zIndex }}
      onClick={handleBackdropClick}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx(modalPanelClass, SIZES[size] || SIZES.lg)}
      >
        <ModalHeader
          title={title}
          titleId={titleId}
          subtitle={subtitle}
          emphasis={headerEmphasis}
          icon={Icon}
          tone={tone}
          onClose={showCloseButton ? onClose : undefined}
        />

        <div className="flex-1 overflow-y-auto px-5 py-5 text-sm text-slate-700 dark:text-slate-200">
          {message ? (
            <p className="mb-4 leading-relaxed text-slate-700 dark:text-slate-200">
              {message}
            </p>
          ) : null}
          {children}
        </div>

        {actions.length > 0 || footerStart ? (
          <div
            className={cx(
              "flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-200/80 bg-slate-50/80 px-5 py-3.5 dark:border-slate-700/80 dark:bg-slate-800/40",
              footerStart ? "justify-between" : "justify-end",
            )}
          >
            {footerStart ? (
              <div className="min-w-0 flex-1 basis-auto">{footerStart}</div>
            ) : null}
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
              {actions.map((action, idx) => {
                const v = action.variant || "secondary";
                const buttonVariant =
                  v === "danger" || (v === "primary" && variant === "danger")
                    ? "danger"
                    : v === "success" ||
                        (v === "primary" && variant === "success")
                      ? "success"
                      : v === "primary"
                        ? "primary"
                        : "secondary";
                return (
                  <Button
                    key={idx}
                    variant={buttonVariant}
                    icon={action.icon}
                    loading={action.loading}
                    disabled={action.disabled}
                    onClick={action.onClick}
                  >
                    {action.label}
                  </Button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default UnifiedModal;
