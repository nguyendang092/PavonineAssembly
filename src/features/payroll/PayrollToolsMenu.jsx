import { memo, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAttendanceFilterDropdownPlacement } from "@/features/attendance/useAttendanceToolbarDropdownPlacement";
import { useCloseDropdownOnScroll } from "@/hooks/useCloseDropdownOnScroll";
import { PayrollTimesheetPresenceFilterFields } from "@/features/payroll/PayrollTimesheetPresenceFilters";
import {
  countActivePayrollTimesheetPresenceFilters,
  PAYROLL_SHORT_HOURS_FILTER,
  PAYROLL_TIMESHEET_PRESENCE_FILTER,
} from "@/features/payroll/timesheet/payrollMonthTimesheetFilters";
import {
  LuCircleCheck,
  LuClock,
  LuDownload,
  LuMoon,
  LuTable2,
  LuTimerOff,
} from "react-icons/lu";
import {
  ToolsMenuCollapsibleSection,
  ToolsMenuHeader,
  ToolsMenuItem,
  ToolsMenuSection,
  ToolsMenuTrigger,
  toolsMenuPanelClass,
} from "@/components/ui/ToolsMenu";

function PayrollToolsMenu({
  tlPage,
  t,
  onOpenMonthlyTimesheet,
  onOpenMonthlyTimeInOut,
  onOpenEarlyOt,
  onOpenLateOt,
  onOpenNightOt,
  onExportOneDay,
  onExportRange,
  showEarlyOtAction,
  showLateOtAction,
  showNightOtAction = false,
  showMonthlyTimeInOut = true,
  showPresenceFilters = false,
  workHoursFilter,
  leaveTypeFilter,
  overtimeFilter,
  shortHoursFilter,
  onWorkHoursFilterChange,
  onLeaveTypeFilterChange,
  onOvertimeFilterChange,
  onShortHoursFilterChange,
  filtersDisabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [presenceFiltersOpen, setPresenceFiltersOpen] = useState(false);
  const anchorRef = useRef(null);
  const panelRef = useRef(null);
  const placement = useAttendanceFilterDropdownPlacement(open, anchorRef);

  const close = useCallback(() => setOpen(false), []);

  const activeFilterCount = showPresenceFilters
    ? countActivePayrollTimesheetPresenceFilters({
        workHoursFilter,
        leaveTypeFilter,
        overtimeFilter,
        shortHoursFilter,
      })
    : 0;

  const handleClearFilters = useCallback(() => {
    onWorkHoursFilterChange?.(PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL);
    onLeaveTypeFilterChange?.(PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL);
    onOvertimeFilterChange?.(PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL);
    onShortHoursFilterChange?.(PAYROLL_SHORT_HOURS_FILTER.ALL);
  }, [
    onWorkHoursFilterChange,
    onLeaveTypeFilterChange,
    onOvertimeFilterChange,
    onShortHoursFilterChange,
  ]);

  useCloseDropdownOnScroll(open, panelRef, close);

  useEffect(() => {
    if (!open) setPresenceFiltersOpen(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") close();
    };
    const onClickOutside = (event) => {
      if (event.button != null && event.button !== 0) return;
      const raw = event.target;
      const target =
        raw instanceof Element
          ? raw
          : raw instanceof Node && raw.parentElement
            ? raw.parentElement
            : null;
      if (!target) return;
      if (
        anchorRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      close();
    };
    document.addEventListener("click", onClickOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClickOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  return (
    <div className="relative shrink-0">
      <ToolsMenuTrigger
        ref={anchorRef}
        open={open}
        onClick={() => setOpen((value) => !value)}
        label={t("attendanceList.toolsMenu", { defaultValue: "Công cụ" })}
        badge={activeFilterCount > 0 ? activeFilterCount : null}
      />

      {open && placement
        ? createPortal(
            <div
              ref={panelRef}
              role="menu"
              className={toolsMenuPanelClass}
              style={{
                zIndex: "var(--z-navbar-dropdown, 110)",
                top: placement.top,
                left: placement.left,
                width: Math.max(placement.width, 280),
                maxHeight: placement.maxHeight,
              }}
            >
              <ToolsMenuHeader>
                {t("attendanceList.toolsMenu", { defaultValue: "Công cụ" })}
              </ToolsMenuHeader>
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
                {showPresenceFilters ? (
                  <>
                    <ToolsMenuCollapsibleSection
                      first
                      open={presenceFiltersOpen}
                      onToggle={() => setPresenceFiltersOpen((value) => !value)}
                      label={tlPage("monthlyTimesheetFiltersMenu", "Bộ lọc")}
                      badge={
                        activeFilterCount > 0 ? (
                          <span className="inline-flex min-w-[1.125rem] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold leading-none text-white">
                            {activeFilterCount}
                          </span>
                        ) : null
                      }
                      action={
                        activeFilterCount > 0 ? (
                          <button
                            type="button"
                            className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-200"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleClearFilters();
                            }}
                          >
                            {tlPage("monthlyTimesheetFiltersClear", "Xóa")}
                          </button>
                        ) : null
                      }
                    />
                    {presenceFiltersOpen ? (
                      <PayrollTimesheetPresenceFilterFields
                        workHoursFilter={workHoursFilter}
                        leaveTypeFilter={leaveTypeFilter}
                        overtimeFilter={overtimeFilter}
                        shortHoursFilter={shortHoursFilter}
                        onWorkHoursFilterChange={onWorkHoursFilterChange}
                        onLeaveTypeFilterChange={onLeaveTypeFilterChange}
                        onOvertimeFilterChange={onOvertimeFilterChange}
                        onShortHoursFilterChange={onShortHoursFilterChange}
                        tl={tlPage}
                        disabled={filtersDisabled}
                        layout="toolsMenu"
                      />
                    ) : null}
                  </>
                ) : null}
                <ToolsMenuSection
                  first={!showPresenceFilters}
                  label={tlPage("toolsSectionView", "Xem giờ công")}
                />
                <ToolsMenuItem
                  role="menuitem"
                  icon={LuTable2}
                  title={tlPage("monthlyTimesheetButton", "Bảng chấm công")}
                  hint={tlPage(
                    "monthlyGridMenuTimesheetDesc",
                    "Giờ công, phép, hệ số tăng ca",
                  )}
                  onClick={() => {
                    close();
                    onOpenMonthlyTimesheet();
                  }}
                />
                {showMonthlyTimeInOut ? (
                  <ToolsMenuItem
                    role="menuitem"
                    icon={LuClock}
                    title={tlPage(
                      "monthlyTimeInOutButton",
                      "Giờ vào / ra tháng",
                    )}
                    hint={tlPage(
                      "monthlyGridMenuTimeInOutDesc",
                      "Giờ vào & giờ ra mỗi ngày",
                    )}
                    onClick={() => {
                      close();
                      onOpenMonthlyTimeInOut();
                    }}
                  />
                ) : null}

                {showEarlyOtAction || showLateOtAction || showNightOtAction ? (
                  <ToolsMenuSection
                    label={t("attendanceList.toolsSectionActions", {
                      defaultValue: "Chức năng",
                    })}
                  />
                ) : null}
                {showEarlyOtAction ? (
                  <ToolsMenuItem
                    role="menuitem"
                    icon={LuCircleCheck}
                    title={tlPage("earlyOtPaperworkButton", "Xác nhận tăng ca")}
                    hint={tlPage(
                      "earlyOtPaperworkHint",
                      "TC sớm (giấy): trước 06:00 → 2h (05:40–06:40 + 06:40–07:40); từ 06:00 → 06:40–07:40 (1h).",
                    )}
                    onClick={() => {
                      close();
                      onOpenEarlyOt();
                    }}
                  />
                ) : null}
                {showLateOtAction ? (
                  <ToolsMenuItem
                    role="menuitem"
                    icon={LuTimerOff}
                    title={tlPage("lateOtPaperworkButton", "Không TC >17:30")}
                    hint={tlPage(
                      "lateOtPaperworkHint",
                      "Đánh dấu những nhân viên ra sau 17:30 nhưng KHÔNG tính tăng ca.",
                    )}
                    onClick={() => {
                      close();
                      onOpenLateOt();
                    }}
                  />
                ) : null}
                {showNightOtAction ? (
                  <ToolsMenuItem
                    role="menuitem"
                    icon={LuMoon}
                    title={tlPage(
                      "nightOtPaperworkButton",
                      "Xác nhận tăng ca đêm",
                    )}
                    hint={tlPage(
                      "nightOtPaperworkHint",
                      "Giờ vào 22:00–05:00 → hệ số tăng ca ×2.7 (ngày thường).",
                    )}
                    onClick={() => {
                      close();
                      onOpenNightOt?.();
                    }}
                  />
                ) : null}

                <ToolsMenuSection
                  label={tlPage("toolsSectionExport", "Xuất Excel")}
                />
                <ToolsMenuItem
                  role="menuitem"
                  icon={LuDownload}
                  title={tlPage(
                    "exportExcelOneDay",
                    "Một ngày (ngày đang chọn)",
                  )}
                  hint={tlPage(
                    "exportExcelHint",
                    "Xuất toàn bộ nhân viên trong ngày (theo dữ liệu điểm danh), đủ các cột giờ như trên bảng.",
                  )}
                  onClick={() => {
                    close();
                    onExportOneDay();
                  }}
                />
                <ToolsMenuItem
                  role="menuitem"
                  icon={LuDownload}
                  title={tlPage("exportExcelRange", "Nhiều ngày")}
                  hint={tlPage(
                    "exportExcelRangeHint",
                    "Xuất Excel nhiều ngày: chọn từ ngày và đến ngày (mặc định hôm nay).",
                  )}
                  onClick={() => {
                    close();
                    onExportRange();
                  }}
                />
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

export default memo(PayrollToolsMenu);
