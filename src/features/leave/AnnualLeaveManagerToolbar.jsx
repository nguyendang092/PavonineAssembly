import { memo } from "react";
import HrDebouncedSearchField from "@/components/ui/HrDebouncedSearchField";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { cx, fieldClass } from "@/components/ui/uiClasses";
import { hrToolbarClass } from "@/features/attendance/HrPageHeader";

function AnnualLeaveManagerToolbar({
  t,
  year,
  yearOptions,
  monthFilter,
  monthOptions,
  searchResetKey,
  onDebouncedSearchChange,
  deptFilter,
  departments,
  displayRowCount,
  deptFilterPending = false,
  onYearChange,
  onMonthFilterChange,
  onDeptFilterChange,
  tools = null,
}) {
  const selectClass = fieldClass({ size: "sm", inline: true });

  return (
    <div
      className={cx(hrToolbarClass, "mb-1")}
      role="toolbar"
      aria-label={t("annualLeave.title")}
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        <select
          className={cx(selectClass, "w-24")}
          value={year}
          onChange={onYearChange}
          aria-label={t("annualLeave.year")}
        >
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <select
          className={cx(selectClass, "w-28")}
          value={monthFilter}
          onChange={onMonthFilterChange}
          aria-label={t("annualLeave.workHoursMonthLabel", {
            defaultValue: "Tháng",
          })}
        >
          <option value="">
            {t("annualLeave.workHoursAllMonths", { defaultValue: "Tất cả" })}
          </option>
          {monthOptions.map((month) => (
            <option key={month} value={month}>
              {t("annualLeave.workHoursMonthOption", {
                defaultValue: "{{month}}/{{year}}",
                month,
                year,
              })}
            </option>
          ))}
        </select>
        <select
          className={cx(selectClass, "w-44 max-w-full")}
          value={deptFilter}
          onChange={onDeptFilterChange}
          aria-label={t("annualLeave.filterDeptLabel", {
            defaultValue: "Bộ phận",
          })}
          aria-busy={deptFilterPending || undefined}
        >
          <option value="">{t("annualLeave.allDepartments")}</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        {deptFilterPending ? (
          <span
            className="inline-flex shrink-0 items-center"
            aria-live="polite"
          >
            <LoadingSpinner size="xs" className="shrink-0" />
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 items-center gap-1.5 sm:shrink-0">
        <span
          className="hidden whitespace-nowrap text-xs text-slate-500 tabular-nums md:inline dark:text-slate-400"
          aria-live="polite"
        >
          {t("annualLeave.rowCount", { count: displayRowCount })}
        </span>
        <HrDebouncedSearchField
          resetKey={searchResetKey}
          onDebouncedChange={onDebouncedSearchChange}
          placeholder={t("annualLeave.searchPlaceholder")}
          aria-label={t("annualLeave.searchLabel", {
            defaultValue: "Tìm kiếm",
          })}
          className={cx(selectClass, "min-w-0 flex-1 sm:w-64 sm:flex-none")}
        />
        {tools}
      </div>
    </div>
  );
}

function areToolbarPropsEqual(prev, next) {
  return (
    prev.t === next.t &&
    prev.year === next.year &&
    prev.yearOptions === next.yearOptions &&
    prev.monthFilter === next.monthFilter &&
    prev.monthOptions === next.monthOptions &&
    prev.searchResetKey === next.searchResetKey &&
    prev.deptFilter === next.deptFilter &&
    prev.departments === next.departments &&
    prev.displayRowCount === next.displayRowCount &&
    prev.deptFilterPending === next.deptFilterPending &&
    prev.onYearChange === next.onYearChange &&
    prev.onMonthFilterChange === next.onMonthFilterChange &&
    prev.onDebouncedSearchChange === next.onDebouncedSearchChange &&
    prev.onDeptFilterChange === next.onDeptFilterChange &&
    prev.tools === next.tools
  );
}

export default memo(AnnualLeaveManagerToolbar, areToolbarPropsEqual);
