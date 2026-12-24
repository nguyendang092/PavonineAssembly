import { LuChevronDown } from "react-icons/lu";
import { cx } from "@/components/ui/uiClasses";

/** Một dòng chọn (checkbox) trong danh sách lọc. */
export const advancedFilterOptionClass =
  "flex cursor-pointer items-center gap-2 border-b border-slate-100 px-3 py-2 text-sm text-slate-700 last:border-b-0 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/70";

/** Dòng "Chọn tất cả" ở đầu danh sách lọc. */
export const advancedFilterSelectAllClass = cx(
  advancedFilterOptionClass,
  "bg-slate-50 font-semibold dark:bg-slate-800/60",
);

export const advancedFilterCheckboxClass =
  "h-4 w-4 shrink-0 cursor-pointer accent-brand-600";

/**
 * Khối mở / đóng trong modal "Lọc nâng cao" (Bộ phận, Loại phép, Ngày vào làm).
 * `count` > 0 thì hiện số lựa chọn đang áp dụng cạnh tên khối.
 */
export default function AdvancedFilterSection({
  icon: Icon,
  label,
  open,
  onToggle,
  count = 0,
  children,
}) {
  return (
    <div className="mb-3 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/70"
      >
        {Icon ? (
          <Icon
            aria-hidden
            className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-200"
          />
        ) : null}
        <span className="min-w-0 flex-1">{label}</span>
        {count > 0 ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-white">
            {count}
          </span>
        ) : null}
        <LuChevronDown
          aria-hidden
          className={cx(
            "h-4 w-4 shrink-0 text-slate-400 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open ? (
        <div className="border-t border-slate-200 dark:border-slate-700">
          {children}
        </div>
      ) : null}
    </div>
  );
}
