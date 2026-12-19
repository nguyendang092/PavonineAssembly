import { LuInbox } from "react-icons/lu";
import { cx } from "./uiClasses";

/**
 * Trạng thái rỗng / không có kết quả: một câu nói rõ vì sao + việc cần làm.
 * `action`: thường là một `Button` phụ (vd "Xoá bộ lọc").
 *
 * @param {{ title: import("react").ReactNode, hint?: import("react").ReactNode, icon?: import("react").ElementType, action?: import("react").ReactNode, compact?: boolean, className?: string }} props
 */
export default function EmptyState({
  title,
  hint,
  icon: Icon = LuInbox,
  action,
  compact = false,
  className = "",
}) {
  return (
    <div
      className={cx(
        "flex flex-col items-center gap-2 px-4 text-center",
        compact ? "py-6" : "py-12",
        className,
      )}
    >
      <Icon
        aria-hidden
        className="h-8 w-8 text-slate-400 dark:text-slate-500"
      />
      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
        {title}
      </p>
      {hint ? (
        <p className="max-w-md text-sm text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
