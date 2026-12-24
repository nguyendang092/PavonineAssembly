import { memo, useCallback } from "react";
import { getYearMonthFromDateKey, shiftMonthKey } from "@/utils/dateKey";
import { fieldClass, iconButtonClass } from "@/components/ui/uiClasses";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";

/**
 * Chọn tháng xem lưới chấm công — `<input type="month">` + nút tháng trước/sau.
 */
function PayrollMonthNavigator({
  monthFirstKey,
  onMonthFirstKeyChange,
  disabled = false,
  tlPage,
  className = "",
}) {
  const monthInputValue = getYearMonthFromDateKey(monthFirstKey);

  const handleMonthInput = useCallback(
    (event) => {
      const ym = String(event.target.value ?? "").trim();
      if (!/^\d{4}-\d{2}$/.test(ym)) return;
      onMonthFirstKeyChange(`${ym}-01`);
    },
    [onMonthFirstKeyChange],
  );

  const goPrevMonth = useCallback(() => {
    onMonthFirstKeyChange(shiftMonthKey(monthFirstKey, -1));
  }, [monthFirstKey, onMonthFirstKeyChange]);

  const goNextMonth = useCallback(() => {
    onMonthFirstKeyChange(shiftMonthKey(monthFirstKey, 1));
  }, [monthFirstKey, onMonthFirstKeyChange]);

  const prevLabel = tlPage("monthlyTimesheetPrevMonth", "Tháng trước");
  const nextLabel = tlPage("monthlyTimesheetNextMonth", "Tháng sau");
  const monthLabel = tlPage("monthlyTimesheetMonthPicker", "Chọn tháng xem");

  return (
    <div
      className={`flex shrink-0 items-center gap-0.5 rounded-md border border-brand-200 bg-white/95 px-0.5 py-0.5 shadow-sm dark:border-brand-500/40 dark:bg-slate-900/90 ${className}`}
    >
      <button
        type="button"
        onClick={goPrevMonth}
        disabled={disabled}
        aria-label={prevLabel}
        title={prevLabel}
        className={iconButtonClass()}
      >
        <LuChevronLeft aria-hidden />
      </button>
      <input
        type="month"
        value={monthInputValue}
        onChange={handleMonthInput}
        disabled={disabled}
        aria-label={monthLabel}
        title={monthLabel}
        className={fieldClass({
          size: "sm",
          inline: true,
          className: "min-w-0 max-w-[9.5rem] font-semibold",
        })}
      />
      <button
        type="button"
        onClick={goNextMonth}
        disabled={disabled}
        aria-label={nextLabel}
        title={nextLabel}
        className={iconButtonClass()}
      >
        <LuChevronRight aria-hidden />
      </button>
    </div>
  );
}

export default memo(PayrollMonthNavigator);
