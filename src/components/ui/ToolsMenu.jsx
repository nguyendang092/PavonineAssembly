import { forwardRef } from "react";
import { LuChevronDown, LuSlidersHorizontal } from "react-icons/lu";
import { buttonClass, cx } from "@/components/ui/uiClasses";

/**
 * Khối dùng chung cho menu "Công cụ" thả xuống (điểm danh, bảng lương…).
 * Icon truyền vào là component Lucide (`react-icons/lu`), không dùng emoji.
 */

const sectionShellClass =
  "flex w-full shrink-0 items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 text-left text-xs font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400";
const sectionBaseClass = cx(sectionShellClass, "px-4 py-1.5");

/** Khung thả xuống (portal, `position: fixed`) — đặt `top/left/width/maxHeight` qua `style`. */
export const toolsMenuPanelClass =
  "attendance-tools-dropdown attendance-toolbar-controls fixed flex flex-col overflow-hidden overscroll-contain rounded-lg border border-slate-200 bg-white shadow-2xl dark:border-slate-600 dark:bg-slate-900";

/**
 * Nút mở menu "Công cụ" — nút chính cỡ nhỏ, icon thanh trượt, mũi tên xoay khi mở.
 * `badge`: số / dấu đang áp dụng (vd số bộ lọc).
 */
export const ToolsMenuTrigger = forwardRef(function ToolsMenuTrigger(
  {
    open,
    label,
    badge = null,
    busy = false,
    icon: Icon = LuSlidersHorizontal,
    className = "",
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={open}
      aria-haspopup="menu"
      aria-busy={busy || undefined}
      className={buttonClass({
        variant: "primary",
        size: "sm",
        className: cx("w-full sm:w-auto", className),
      })}
      {...rest}
    >
      <Icon aria-hidden />
      {label}
      {badge != null && badge !== false ? (
        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white/25 px-1 text-[10px] font-semibold leading-none">
          {badge}
        </span>
      ) : null}
      <LuChevronDown
        aria-hidden
        className={cx(
          "h-3.5 w-3.5 opacity-90 transition-transform",
          open && "rotate-180",
        )}
      />
    </button>
  );
});

export function ToolsMenuHeader({ children }) {
  return (
    <div className="shrink-0 border-b border-brand-700 bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white">
      {children}
    </div>
  );
}

export function ToolsMenuSection({ label, first = false, action = null }) {
  return (
    <div className={cx(sectionBaseClass, !first && "border-t")}>
      <span>{label}</span>
      {action}
    </div>
  );
}

export function ToolsMenuCollapsibleSection({
  label,
  open,
  onToggle,
  first = false,
  badge = null,
  action = null,
}) {
  return (
    <div
      className={cx(
        sectionShellClass,
        "transition hover:bg-slate-100 dark:hover:bg-slate-800",
        !first && "border-t",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex min-w-0 flex-1 items-center gap-1.5 px-4 py-1.5 text-left"
      >
        <span>{label}</span>
        {badge}
        <LuChevronDown
          aria-hidden
          className={cx(
            "ml-auto h-3.5 w-3.5 shrink-0 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {action ? <span className="shrink-0 pr-4">{action}</span> : null}
    </div>
  );
}

export function ToolsMenuItem({
  icon: Icon,
  title,
  hint,
  onClick,
  active = false,
  danger = false,
  disabled = false,
  as: Tag = "button",
  children,
  ...rest
}) {
  return (
    <Tag
      type={Tag === "button" ? "button" : undefined}
      disabled={Tag === "button" ? disabled : undefined}
      aria-disabled={Tag !== "button" && disabled ? true : undefined}
      onClick={onClick}
      className={cx(
        "flex w-full shrink-0 items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-800",
        Tag !== "button" && "cursor-pointer",
        Tag !== "button" && disabled && "pointer-events-none opacity-45",
        danger
          ? "text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-500/10"
          : active
            ? "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
            : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800",
      )}
      {...rest}
    >
      {Icon ? (
        <Icon aria-hidden className="h-4 w-4 shrink-0 opacity-80" />
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        {hint ? (
          <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
            {hint}
          </span>
        ) : null}
      </span>
      {children}
    </Tag>
  );
}
