import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  enrichPayrollMonthRepByIdWithMasterEmployees,
  isPayrollMonthChunkFetchError,
} from "@/features/payroll/timesheet/payrollMonthlyGridData";
import {
  buildPayrollMonthTimesheetFlagsById,
  filterPayrollMonthTimesheetRowIds,
  needsPayrollMonthTimesheetPresenceFlags,
  PAYROLL_TIMESHEET_PRESENCE_FILTER,
  PAYROLL_SHORT_HOURS_FILTER,
} from "@/features/payroll/timesheet/payrollMonthTimesheetFilters";
import { PAYROLL_MONTHLY_SUBROWS } from "@/features/payroll/timesheet/payrollMonthlyCoefficientBuckets";
import {
  buildPayrollMonthlyTimesheetDetailHeadersByGroup,
  monthlyDetailTotalColsPerBlock,
  payrollMonthlyTimesheetTotalColCount,
} from "@/features/payroll/timesheet/payrollMonthlyTimesheetLayout";
import { EMPTY_PAYROLL_MONTHLY_ANNUAL_LEAVE_COLS } from "@/features/payroll/timesheet/payrollMonthlyTimesheetAnnualLeaveCols";
import Button from "@/components/ui/Button";
import ModalHeader from "@/components/ui/ModalHeader";
import {
  badgeClass,
  buttonClass,
  cx,
  fieldClass,
  modalSurfaceClass,
} from "@/components/ui/uiClasses";
import { LuCalendarRange, LuRefreshCw } from "react-icons/lu";
import AttendanceEmployeeFormModal from "@/features/attendance/form/AttendanceEmployeeFormModal";
import AttendanceOffHolidayDaysControl from "@/features/attendance/AttendanceOffHolidayDaysControl";
import PayrollMonthGridLoadingOverlay from "@/features/payroll/timesheet/PayrollMonthGridLoadingOverlay";
import {
  buildPayrollMonthGridOverlayCopy,
  usePayrollMonthModalScrollLock,
} from "@/features/payroll/timesheet/payrollMonthModalUi";
import { isSeasonalAttendanceRoot } from "@/domain/hr/seasonalStt";
import { usePayrollMonthDayChunks } from "@/features/payroll/timesheet/usePayrollMonthDayChunks";
import { invalidateAnnualLeaveMonthWorkSummaryPersistCache } from "@/features/leave/annualLeaveMonthWorkSummaryPersistCache";
import { annualLeaveYearFromDateKey } from "@/features/leave/annualLeaveBalanceLookup";
import { usePayrollMonthEmployeeIndex } from "@/features/payroll/timesheet/usePayrollMonthEmployeeIndex";
import { usePayrollMonthSummaries } from "@/features/payroll/timesheet/usePayrollMonthSummaries";
import PayrollDepartmentMultiSelect from "@/features/payroll/PayrollDepartmentMultiSelect";
import PayrollMonthNavigator from "@/features/payroll/timesheet/PayrollMonthNavigator";
import PayrollRangeExcelExportModal from "@/features/payroll/PayrollRangeExcelExportModal";
import PayrollTimesheetPresenceFiltersMenu from "@/features/payroll/PayrollTimesheetPresenceFiltersMenu";
import { normalizeDepartmentKey } from "@/domain/hr/departmentKey";
import { useToastWhen } from "@/hooks/useToastWhen";
import "./payrollMonthlyTimesheetModal.css";
import {
  MONTHLY_TIMESHEET_VIRTUAL_OVERSCAN,
  MONTHLY_TIMESHEET_VIRTUAL_THRESHOLD,
  MONTH_DAY_COL_WIDTH,
  PayrollMonthlyTimesheetEmployeeBlock,
  STICKY_COL_WIDTHS,
  STRONG_BORDER_CLASS,
  TIMESHEET_ZOOM_CSS_OK,
  TIMESHEET_ZOOM_DEFAULT_IDX,
  TIMESHEET_ZOOM_LEVELS,
  TIMESHEET_ZOOM_STORAGE_KEY,
  buildPayrollMonthEmployeeDayCells,
  payrollMonthlyEmpBlockScrollHeight,
  readStoredTimesheetZoomIdx,
} from "./PayrollMonthlyTimesheetRows";
import PayrollMonthlyTimesheetZoomControl from "./PayrollMonthlyTimesheetZoomControl";
import {
  PayrollMonthlyTimesheetHead,
  PayrollMonthlyTimesheetPadBody,
} from "./PayrollMonthlyTimesheetHead";
import {
  buildPayrollMonthDayMeta,
  usePayrollMonthDayCellEditor,
  usePayrollMonthView,
  usePersistedZoom,
} from "./usePayrollMonthModalShared";
import {
  usePayrollMonthHeaderRowTops,
  usePayrollMonthRemoteUpdate,
  usePayrollMonthlyAnnualLeaveCols,
  usePayrollMonthlyTimesheetExport,
} from "./usePayrollMonthlyTimesheetParts";

/** Ngày tải lỗi không mở form sửa. */
const isPayrollMonthChunkEditable = (chunk) =>
  !isPayrollMonthChunkFetchError(chunk);

/**
 * Modal: lưới theo dõi cả tháng — dữ liệu mỗi ngày qua `buildPayrollMonthDayChunkFromRaw`
 * (cùng pipeline bảng lương: merge + `payrollEarlyOtPaperwork` trên dòng).
 */
export default function PayrollMonthlyTimesheetModal({
  open,
  onClose,
  anchorDateKey,
  displayLocale = "vi-VN",
  tlPage,
  searchTerm = "",
  departmentFilter = "",
  /** Danh sách BP trên trang lương (`PayrollSalaryCalculator`) — đồng bộ ô «Tất cả bộ phận». */
  payrollDepartmentOptions,
  /** Gọi khi đổi BP trong modal — giữ một state với `departmentFilter` trên trang lương. */
  onDepartmentFilterChange,
  workHoursFilter: workHoursFilterProp,
  leaveTypeFilter: leaveTypeFilterProp,
  overtimeFilter: overtimeFilterProp,
  shortHoursFilter: shortHoursFilterProp,
  onWorkHoursFilterChange,
  onLeaveTypeFilterChange,
  onOvertimeFilterChange,
  onShortHoursFilterChange,
  normalizeDepartment = normalizeDepartmentKey,
  /** Mở form điểm danh khi bấm ô ngày — cùng quyền với bảng lương. */
  user = null,
  userRole = null,
  userDepartments = null,
  onAlert,
  /** Danh sách NV ngày đang chọn trên trang lương (fallback khi mở form). */
  employees = [],
  /** Firebase root — `attendance` (mặc định) hoặc `seasonalAttendance`. */
  attendanceRootPath = "attendance",
}) {
  const [localNameFilter, setLocalNameFilter] = useState("");
  const [selectedDepartments, setSelectedDepartments] = useState([]);
  const [internalWorkHoursFilter, setInternalWorkHoursFilter] = useState(
    PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL,
  );
  const [internalLeaveTypeFilter, setInternalLeaveTypeFilter] = useState(
    PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL,
  );
  const [internalOvertimeFilter, setInternalOvertimeFilter] = useState(
    PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL,
  );
  const [internalShortHoursFilter, setInternalShortHoursFilter] = useState(
    PAYROLL_SHORT_HOURS_FILTER.ALL,
  );
  const workHoursFilter = workHoursFilterProp ?? internalWorkHoursFilter;
  const leaveTypeFilter = leaveTypeFilterProp ?? internalLeaveTypeFilter;
  const overtimeFilter = overtimeFilterProp ?? internalOvertimeFilter;
  const shortHoursFilter = shortHoursFilterProp ?? internalShortHoursFilter;
  const setWorkHoursFilter =
    onWorkHoursFilterChange ?? setInternalWorkHoursFilter;
  const setLeaveTypeFilter =
    onLeaveTypeFilterChange ?? setInternalLeaveTypeFilter;
  const setOvertimeFilter = onOvertimeFilterChange ?? setInternalOvertimeFilter;
  const setShortHoursFilter =
    onShortHoursFilterChange ?? setInternalShortHoursFilter;
  const tableWrapRef = useRef(null);
  const tableBodyScrollRef = useRef(null);
  const [summaryDirtyPatch, setSummaryDirtyPatch] = useState(null);
  const { viewMonthFirstKey, setViewMonthFirstKey, monthRange, monthTitle } =
    usePayrollMonthView({ open, anchorDateKey, displayLocale });

  useEffect(() => {
    if (!open) return;
    const initial = String(departmentFilter ?? "").trim();
    setSelectedDepartments(initial ? [initial] : []);
    if (workHoursFilterProp === undefined) {
      setInternalWorkHoursFilter(PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL);
      setInternalLeaveTypeFilter(PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL);
      setInternalOvertimeFilter(PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL);
      setInternalShortHoursFilter(PAYROLL_SHORT_HOURS_FILTER.ALL);
    }
  }, [open, departmentFilter, workHoursFilterProp]);

  const isSeasonalTimesheetSource =
    isSeasonalAttendanceRoot(attendanceRootPath);
  const includeAnnualLeaveCols = !isSeasonalTimesheetSource;
  const timesheetTitleKey = isSeasonalTimesheetSource
    ? "seasonalMonthlyTimesheetTitle"
    : "monthlyTimesheetTitle";
  const timesheetTitleDefault = isSeasonalTimesheetSource
    ? "Bảng chấm công tháng — nhân viên thời vụ"
    : "Bảng chấm công tháng";

  const {
    zoomIdx: timesheetZoomIdx,
    zoom: timesheetZoom,
    bumpZoom: bumpTimesheetZoom,
    resetZoom: resetTimesheetZoom,
  } = usePersistedZoom({
    levels: TIMESHEET_ZOOM_LEVELS,
    defaultIdx: TIMESHEET_ZOOM_DEFAULT_IDX,
    storageKey: TIMESHEET_ZOOM_STORAGE_KEY,
    readStored: readStoredTimesheetZoomIdx,
  });

  const {
    displayDayChunks,
    loading,
    loadingMore,
    isRevalidating,
    isGridBusy,
    isDisplayStale,
    errorDayCount,
    error,
    setError,
    loadMonth,
    patchDay,
    patchDays,
    monthLoadToken,
    cacheKey,
  } = usePayrollMonthDayChunks({
    monthKeys: monthRange.keys,
    attendanceRootPath,
    tlPage,
    emptyMessageKey: isSeasonalTimesheetSource
      ? "seasonalMonthlyTimesheetEmpty"
      : "monthlyTimesheetEmpty",
    emptyMessageDefault: isSeasonalTimesheetSource
      ? "Không có dữ liệu điểm danh thời vụ trong tháng này."
      : "Không có dữ liệu điểm danh nào trong tháng này.",
  });

  useEffect(() => {
    if (!open) return;
    setSummaryDirtyPatch(null);
    void loadMonth();
  }, [open, loadMonth]);

  useEffect(() => {
    if (!open) return;
    setSummaryDirtyPatch(null);
  }, [open, monthRange.first]);

  useEffect(() => {
    if (open) return;
    setSummaryDirtyPatch(null);
  }, [open]);

  usePayrollMonthModalScrollLock(open);

  const { sortedIds, repById, chunkByDate } =
    usePayrollMonthEmployeeIndex(displayDayChunks);

  const summaryRepById = useMemo(
    () => enrichPayrollMonthRepByIdWithMasterEmployees(repById, employees),
    [repById, employees],
  );

  const anchorDayMeta = useMemo(() => {
    const ch = chunkByDate.get(monthRange.first);
    return {
      isOffDay: Boolean(ch?.isOffDay),
      isHolidayDay: Boolean(ch?.isHolidayDay),
      isCompensatoryDay: Boolean(ch?.isCompensatoryDay),
    };
  }, [monthRange.first, chunkByDate]);

  const tlAttendance = useCallback(
    (key, defaultValue, options = {}) => tlPage(key, defaultValue, options),
    [tlPage],
  );

  const { hasRemoteUpdate, setHasRemoteUpdate } = usePayrollMonthRemoteUpdate({
    open,
    monthFirstKey: monthRange.first,
    cacheKey,
    loading,
    loadingMore,
    displayDayChunks,
  });

  const {
    dayCellFormOpen,
    dayCellFormDate,
    dayCellFormRowId,
    dayCellFormInitial,
    dayCellFormEmployees,
    closeDayCellForm,
    openDayCellEditor,
  } = usePayrollMonthDayCellEditor({
    open,
    viewMonthFirstKey,
    user,
    userRole,
    userDepartments,
    onAlert,
    tlPage,
    chunkByDate,
    repById,
    isChunkEditable: isPayrollMonthChunkEditable,
  });

  useToastWhen(
    error &&
      error !==
        tlPage(
          isSeasonalTimesheetSource
            ? "seasonalMonthlyTimesheetEmpty"
            : "monthlyTimesheetEmpty",
          isSeasonalTimesheetSource
            ? "Không có dữ liệu điểm danh thời vụ trong tháng này."
            : "Không có dữ liệu điểm danh nào trong tháng này.",
        )
      ? error
      : "",
  );
  useToastWhen(
    errorDayCount > 0
      ? tlPage(
          "monthlyTimesheetErrorDays",
          "{{count}} ngày tải lỗi — dữ liệu các ngày này có thể chưa chính xác.",
          { count: errorDayCount },
        )
      : "",
    "error",
    errorDayCount > 0 ? "payroll-error-days" : "",
  );
  useToastWhen(
    hasRemoteUpdate
      ? tlPage(
          "monthlyTimesheetRemoteUpdate",
          "Có cập nhật mới từ người dùng khác.",
        )
      : "",
    "warning",
  );

  const handleDayCellSaved = useCallback(
    async (payload) => {
      const dateKey =
        typeof payload === "string"
          ? payload
          : (payload?.dateKey ?? dayCellFormDate);
      if (!dateKey) {
        void loadMonth({ force: true });
        return;
      }

      const hintRowIds = dayCellFormRowId ? [dayCellFormRowId] : [];
      const result = await patchDay(dateKey, {
        dayRaw: typeof payload === "object" ? payload?.dayRaw : null,
        firebaseKey:
          typeof payload === "object" ? payload?.firebaseKey : undefined,
        persistedNode:
          typeof payload === "object" ? payload?.persistedNode : undefined,
        affectedRowIds: hintRowIds,
      });

      if (result?.success && result.affectedRowIds?.length) {
        const year = annualLeaveYearFromDateKey(dateKey);
        if (year) {
          invalidateAnnualLeaveMonthWorkSummaryPersistCache({
            year,
            attendanceRootPath,
          });
        }
        setSummaryDirtyPatch({
          token: Date.now(),
          employeeIds: result.affectedRowIds,
        });
      }
    },
    [
      patchDay,
      loadMonth,
      dayCellFormDate,
      dayCellFormRowId,
      attendanceRootPath,
    ],
  );

  const departmentOptions = useMemo(() => {
    const set = new Set();
    if (Array.isArray(payrollDepartmentOptions)) {
      for (const raw of payrollDepartmentOptions) {
        const d = String(raw ?? "").trim();
        if (d) set.add(d);
      }
    }
    sortedIds.forEach((id) => {
      const rep = repById.get(id);
      const d = String(rep?.boPhan ?? "").trim();
      if (d) set.add(d);
      for (const dept of rep?.boPhanAll ?? []) {
        const t = String(dept ?? "").trim();
        if (t) set.add(t);
      }
    });
    return [...set].sort((a, b) => a.localeCompare(b, "vi"));
  }, [sortedIds, repById, payrollDepartmentOptions]);

  const effectiveSearchTerm = localNameFilter || searchTerm || "";

  const needsPresenceFlags = needsPayrollMonthTimesheetPresenceFlags({
    workHoursFilter,
    leaveTypeFilter,
    overtimeFilter,
    shortHoursFilter,
  });

  const needsWorkHoursSummary =
    workHoursFilter !== PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL;

  const presenceFlagsById = useMemo(() => {
    if (!needsPresenceFlags) return null;
    return buildPayrollMonthTimesheetFlagsById({
      monthKeys: monthRange.keys,
      chunkByDate,
      sortedIds,
      repById,
      resolveWorkHours: needsWorkHoursSummary,
    });
  }, [
    needsPresenceFlags,
    needsWorkHoursSummary,
    monthRange.keys,
    chunkByDate,
    sortedIds,
    repById,
  ]);

  const presenceFilterState = useMemo(
    () => ({
      workHoursFilter,
      leaveTypeFilter,
      overtimeFilter,
      shortHoursFilter,
    }),
    [workHoursFilter, leaveTypeFilter, overtimeFilter, shortHoursFilter],
  );

  const filteredIds = useMemo(
    () =>
      filterPayrollMonthTimesheetRowIds({
        sortedIds,
        repById,
        searchTerm: effectiveSearchTerm,
        departmentFilters: selectedDepartments,
        normalizeDepartment,
        needsPresenceFlags,
        presenceFlagsById,
        presenceFilters: presenceFilterState,
      }),
    [
      sortedIds,
      repById,
      effectiveSearchTerm,
      selectedDepartments,
      normalizeDepartment,
      needsPresenceFlags,
      presenceFlagsById,
      presenceFilterState,
    ],
  );

  const handleOffHolidayDaysSaved = useCallback(
    async (affectedDateKeys) => {
      if (Array.isArray(affectedDateKeys) && affectedDateKeys.length) {
        await patchDays(affectedDateKeys);
        setSummaryDirtyPatch({
          token: Date.now(),
          employeeIds: filteredIds,
        });
      } else {
        void loadMonth({ force: true });
      }
    },
    [loadMonth, patchDays, filteredIds],
  );

  const {
    monthlySummaryById,
    isSummariesBusy,
    summaryProgress,
    summaryCacheRef,
  } = usePayrollMonthSummaries({
    enabled: open && !loading && !isDisplayStale,
    monthKeys: monthRange.keys,
    chunkByDate,
    filteredIds,
    repById: summaryRepById,
    monthLoadToken,
    dirtyPatch: summaryDirtyPatch,
  });

  const {
    timesheetYear,
    timesheetMonthIndex,
    annualLeaveByEmpKey,
    leaveAggYearData,
    annualLeaveColsByRowId,
  } = usePayrollMonthlyAnnualLeaveCols({
    open,
    includeAnnualLeaveCols,
    monthFirstKey: monthRange.first,
    filteredIds,
    repById,
    monthlySummaryById,
  });

  const isGridFullyBusy = isGridBusy || isSummariesBusy;

  const gridOverlayCopy = useMemo(
    () =>
      buildPayrollMonthGridOverlayCopy({
        tlPage,
        loadingMore,
        isDisplayStale,
        isSummariesBusy,
        summaryProgress,
      }),
    [tlPage, loadingMore, isDisplayStale, isSummariesBusy, summaryProgress],
  );

  const monthDayMeta = useMemo(
    () => buildPayrollMonthDayMeta(monthRange.keys, chunkByDate),
    [monthRange.keys, chunkByDate],
  );

  const monthDayMetaFingerprint = useMemo(
    () =>
      monthDayMeta
        .map(
          (meta) =>
            `${meta.dateKey}:${meta.chunk?.employees?.length ?? 0}:${meta.bodyBg}`,
        )
        .join("|"),
    [monthDayMeta],
  );

  const dayCellsCacheRef = useRef({ fp: "", map: new Map() });

  const getEmployeeRowDays = useCallback(
    (rowId) => {
      const rep = repById.get(rowId);
      if (dayCellsCacheRef.current.fp !== monthDayMetaFingerprint) {
        dayCellsCacheRef.current = {
          fp: monthDayMetaFingerprint,
          map: new Map(),
        };
      }
      let rowDays = dayCellsCacheRef.current.map.get(rowId);
      if (!rowDays) {
        rowDays = buildPayrollMonthEmployeeDayCells({
          monthDayMeta,
          rep,
          rowId,
        });
        dayCellsCacheRef.current.map.set(rowId, rowDays);
      }
      return rowDays;
    },
    [monthDayMeta, monthDayMetaFingerprint, repById],
  );

  const shouldVirtualizeTimesheetBody =
    filteredIds.length >= MONTHLY_TIMESHEET_VIRTUAL_THRESHOLD;

  const empBlockVirtualizer = useVirtualizer({
    count: shouldVirtualizeTimesheetBody ? filteredIds.length : 0,
    getScrollElement: () => tableBodyScrollRef.current,
    estimateSize: () =>
      payrollMonthlyEmpBlockScrollHeight(
        TIMESHEET_ZOOM_CSS_OK ? timesheetZoom : 1,
      ),
    measureElement: (el) => el?.getBoundingClientRect().height ?? 0,
    overscan: MONTHLY_TIMESHEET_VIRTUAL_OVERSCAN,
    getItemKey: (index) => filteredIds[index] ?? index,
  });

  useLayoutEffect(() => {
    if (!open || !shouldVirtualizeTimesheetBody || isGridFullyBusy) return;
    empBlockVirtualizer.measure();
  }, [
    empBlockVirtualizer,
    open,
    shouldVirtualizeTimesheetBody,
    filteredIds.length,
    timesheetZoomIdx,
    monthRange.keys.length,
    isGridFullyBusy,
  ]);

  const timesheetTotalColCount = payrollMonthlyTimesheetTotalColCount(
    monthRange.keys.length,
    { includeAnnualLeaveCols },
  );
  const totalDetailColCount = monthlyDetailTotalColsPerBlock(
    includeAnnualLeaveCols,
  );

  const stickyColsTotalWidth = useMemo(
    () => STICKY_COL_WIDTHS.reduce((sum, w) => sum + w, 0),
    [],
  );
  const monthDaysWidth = monthRange.keys.length * MONTH_DAY_COL_WIDTH;
  const modalMonthViewportWidth = stickyColsTotalWidth + monthDaysWidth + 320;
  const tableViewportHeight = 184 + PAYROLL_MONTHLY_SUBROWS.length * 24 * 4;

  const headerRowTops = usePayrollMonthHeaderRowTops(tableWrapRef, open, [
    monthRange.keys.length,
    filteredIds.length,
    loading,
    loadingMore,
    timesheetZoomIdx,
  ]);

  const detailHeadersByGroup = useMemo(
    () =>
      buildPayrollMonthlyTimesheetDetailHeadersByGroup(tlPage, {
        includeAnnualLeaveCols,
      }),
    [tlPage, includeAnnualLeaveCols],
  );

  const {
    exportModalOpen,
    setExportModalOpen,
    exportBusy,
    handleExportFromModal,
  } = usePayrollMonthlyTimesheetExport({
    tlPage,
    setError,
    sortedIds,
    repById,
    summaryRepById,
    effectiveSearchTerm,
    normalizeDepartment,
    needsPresenceFlags,
    presenceFlagsById,
    presenceFilterState,
    monthKeys: monthRange.keys,
    chunkByDate,
    monthlySummaryById,
    summaryCacheRef,
    detailHeadersByGroup,
    includeAnnualLeaveCols,
    timesheetYear,
    timesheetMonthIndex,
    annualLeaveByEmpKey,
    leaveAggYearData,
  });

  const virtualEmpItems = shouldVirtualizeTimesheetBody
    ? empBlockVirtualizer.getVirtualItems()
    : [];
  const tbodyPadTop =
    shouldVirtualizeTimesheetBody && virtualEmpItems.length > 0
      ? virtualEmpItems[0].start
      : 0;
  const tbodyPadBottom =
    shouldVirtualizeTimesheetBody && virtualEmpItems.length > 0
      ? empBlockVirtualizer.getTotalSize() -
        virtualEmpItems[virtualEmpItems.length - 1].end
      : 0;

  if (!open) return null;

  return createPortal(
    <>
      <div
        className="fixed inset-0 flex flex-col overflow-hidden overscroll-none bg-slate-900/55 p-0 backdrop-blur-sm motion-safe:animate-backdropIn sm:p-4"
        style={{ zIndex: "var(--z-modal-backdrop, 1200)" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="payroll-monthly-timesheet-title"
      >
        <div
          className={cx(
            "mx-auto flex w-full flex-col overflow-hidden",
            modalSurfaceClass,
          )}
          style={{
            maxWidth: `min(calc(100vw - 1rem), ${modalMonthViewportWidth}px)`,
            maxHeight: "calc(100vh - 1rem)",
          }}
        >
          <ModalHeader
            emphasis="solid"
            title={`${tlPage(timesheetTitleKey, timesheetTitleDefault)} (${monthTitle})`}
            titleId="payroll-monthly-timesheet-title"
            icon={LuCalendarRange}
            onClose={onClose}
            actions={
              <>
                {isRevalidating ? (
                  <span className={badgeClass("brand")}>
                    {tlPage("monthlyTimesheetRevalidating", "Đang đồng bộ…")}
                  </span>
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  icon={LuRefreshCw}
                  onClick={() => void loadMonth({ force: true })}
                  disabled={loading}
                >
                  {tlPage("monthlyTimesheetReload", "Tải lại")}
                </Button>
              </>
            }
          />

          <div className="min-h-0 flex flex-1 flex-col p-2 sm:p-3">
            {hasRemoteUpdate ? (
              <div className="mb-2 flex flex-wrap justify-end">
                <button
                  type="button"
                  className={buttonClass({ size: "sm" })}
                  onClick={() => {
                    setHasRemoteUpdate(false);
                    void loadMonth({ force: true });
                  }}
                >
                  {tlPage("monthlyTimesheetReload", "Tải lại")}
                </button>
              </div>
            ) : null}
            {errorDayCount > 0 ? (
              <div className="mb-2 flex flex-wrap justify-end">
                <button
                  type="button"
                  className={buttonClass({ size: "sm" })}
                  onClick={() => {
                    for (const ch of displayDayChunks) {
                      if (isPayrollMonthChunkFetchError(ch)) {
                        void patchDay(ch.dateKey);
                      }
                    }
                  }}
                >
                  {tlPage("monthlyTimesheetRetryErrors", "Thử lại")}
                </button>
              </div>
            ) : null}
            <div className="pm-ts-toolbar mb-2 flex flex-wrap items-center justify-end gap-2 rounded-lg border border-brand-200 bg-brand-50 px-2 py-1.5 shadow-sm dark:border-slate-700 dark:bg-slate-900/70">
              <div className="mr-auto flex shrink-0 flex-wrap items-center gap-2">
                <AttendanceOffHolidayDaysControl
                  user={user}
                  userRole={userRole}
                  selectedDate={monthRange.first}
                  setSelectedDate={() => {}}
                  isOffDay={anchorDayMeta.isOffDay}
                  isHolidayDay={anchorDayMeta.isHolidayDay}
                  isCompensatoryDay={anchorDayMeta.isCompensatoryDay}
                  tl={tlAttendance}
                  attendanceRootPath={attendanceRootPath}
                  showDateInput={false}
                  elevatedOverlay
                  onSaved={handleOffHolidayDaysSaved}
                  className="shrink-0"
                />
                <PayrollMonthNavigator
                  monthFirstKey={monthRange.first}
                  onMonthFirstKeyChange={setViewMonthFirstKey}
                  disabled={loading && !displayDayChunks.length}
                  tlPage={tlPage}
                />
              </div>
              <input
                type="text"
                value={localNameFilter}
                onChange={(e) => setLocalNameFilter(e.target.value)}
                placeholder={tlPage(
                  "monthlyTimesheetFilterNamePlaceholder",
                  "Lọc theo tên / MNV / bộ phận",
                )}
                className={fieldClass({
                  size: "sm",
                  inline: true,
                  className: "w-[220px]",
                })}
              />
              <PayrollTimesheetPresenceFiltersMenu
                workHoursFilter={workHoursFilter}
                leaveTypeFilter={leaveTypeFilter}
                overtimeFilter={overtimeFilter}
                shortHoursFilter={shortHoursFilter}
                onWorkHoursFilterChange={setWorkHoursFilter}
                onLeaveTypeFilterChange={setLeaveTypeFilter}
                onOvertimeFilterChange={setOvertimeFilter}
                onShortHoursFilterChange={setShortHoursFilter}
                tl={tlPage}
                disabled={isGridFullyBusy}
              />
              <PayrollDepartmentMultiSelect
                options={departmentOptions}
                selected={selectedDepartments}
                onChange={setSelectedDepartments}
                disabled={isGridFullyBusy}
                allLabel={tlPage("monthlyTimesheetDeptAll", "Tất cả bộ phận")}
                selectedLabel={tlPage(
                  "exportDepartmentSelected",
                  "Đã chọn {{count}}/{{total}} bộ phận",
                )}
                selectAllLabel={tlPage(
                  "exportDepartmentSelectAll",
                  "Chọn tất cả",
                )}
                clearLabel={tlPage("exportDepartmentClear", "Bỏ chọn")}
                hint={tlPage(
                  "exportDepartmentHint",
                  "Không chọn = xuất tất cả bộ phận",
                )}
              />
              <PayrollMonthlyTimesheetZoomControl
                tlPage={tlPage}
                zoomIdx={timesheetZoomIdx}
                zoom={timesheetZoom}
                onBump={bumpTimesheetZoom}
                onReset={resetTimesheetZoom}
              />
              <button
                type="button"
                onClick={() => setExportModalOpen(true)}
                disabled={
                  isGridFullyBusy ||
                  !sortedIds.length ||
                  !displayDayChunks.length
                }
                className={buttonClass({ variant: "primary", size: "sm" })}
              >
                {tlPage("monthlyTimesheetExportExcel", "Xuất Excel")}
              </button>
            </div>
            <div
              ref={tableBodyScrollRef}
              className="pm-ts-scroll min-h-0 overflow-auto"
              style={{
                height: `min(calc(100vh - 11.5rem), ${tableViewportHeight}px)`,
              }}
            >
              {loading && !displayDayChunks.length ? (
                <PayrollMonthGridLoadingOverlay
                  active
                  mode="inline"
                  message={tlPage(
                    "monthlyTimesheetLoading",
                    "Đang tải dữ liệu...",
                  )}
                />
              ) : error && !displayDayChunks.length ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  {tlPage(
                    "monthlyTimesheetEmpty",
                    "Không có dữ liệu điểm danh nào trong tháng này.",
                  )}
                </p>
              ) : (
                <div
                  ref={tableWrapRef}
                  className="pm-ts-table-wrap relative inline-block min-w-full align-middle"
                  style={{
                    "--pm-ts-day-cell-size": `${MONTH_DAY_COL_WIDTH}px`,
                    ...(TIMESHEET_ZOOM_CSS_OK ? { zoom: timesheetZoom } : {}),
                  }}
                >
                  <PayrollMonthGridLoadingOverlay
                    active={isGridFullyBusy && displayDayChunks.length > 0}
                    message={gridOverlayCopy.message}
                    subtitle={gridOverlayCopy.subtitle}
                  />
                  <table
                    className={`pm-ts-table w-max min-w-full border-collapse text-left text-slate-900 dark:text-slate-100 ${STRONG_BORDER_CLASS}`}
                  >
                    <PayrollMonthlyTimesheetHead
                      tlPage={tlPage}
                      headerRowTops={headerRowTops}
                      monthDayMeta={monthDayMeta}
                      totalDetailColCount={totalDetailColCount}
                      includeAnnualLeaveCols={includeAnnualLeaveCols}
                      detailHeadersByGroup={detailHeadersByGroup}
                    />
                    {shouldVirtualizeTimesheetBody ? (
                      <>
                        <PayrollMonthlyTimesheetPadBody
                          height={tbodyPadTop}
                          colSpan={timesheetTotalColCount}
                        />
                        {virtualEmpItems.map((vi) => {
                          const rowId = filteredIds[vi.index];
                          return (
                            <tbody
                              key={rowId}
                              ref={empBlockVirtualizer.measureElement}
                              data-index={vi.index}
                              className="pm-ts-emp-block"
                            >
                              <PayrollMonthlyTimesheetEmployeeBlock
                                rowId={rowId}
                                empBlockIdx={vi.index}
                                rep={repById.get(rowId)}
                                rowDays={getEmployeeRowDays(rowId)}
                                summaries={monthlySummaryById.get(rowId)}
                                loading={loading}
                                user={user}
                                userRole={userRole}
                                userDepartments={userDepartments}
                                openDayCellEditor={openDayCellEditor}
                                tlPage={tlPage}
                                fmtHours={null}
                                onRetryDay={patchDay}
                                includeAnnualLeaveCols={includeAnnualLeaveCols}
                                annualLeaveCols={
                                  annualLeaveColsByRowId?.get(rowId) ??
                                  EMPTY_PAYROLL_MONTHLY_ANNUAL_LEAVE_COLS
                                }
                              />
                            </tbody>
                          );
                        })}
                        <PayrollMonthlyTimesheetPadBody
                          height={tbodyPadBottom}
                          colSpan={timesheetTotalColCount}
                        />
                      </>
                    ) : (
                      <tbody>
                        {filteredIds.map((rowId, idx) => (
                          <PayrollMonthlyTimesheetEmployeeBlock
                            key={rowId}
                            rowId={rowId}
                            empBlockIdx={idx}
                            rep={repById.get(rowId)}
                            rowDays={getEmployeeRowDays(rowId)}
                            summaries={monthlySummaryById.get(rowId)}
                            loading={loading}
                            user={user}
                            userRole={userRole}
                            userDepartments={userDepartments}
                            openDayCellEditor={openDayCellEditor}
                            tlPage={tlPage}
                            fmtHours={null}
                            onRetryDay={patchDay}
                            includeAnnualLeaveCols={includeAnnualLeaveCols}
                            annualLeaveCols={
                              annualLeaveColsByRowId?.get(rowId) ??
                              EMPTY_PAYROLL_MONTHLY_ANNUAL_LEAVE_COLS
                            }
                          />
                        ))}
                      </tbody>
                    )}
                  </table>
                  {!filteredIds.length && displayDayChunks.length ? (
                    <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-300">
                      {tlPage(
                        "monthlyTimesheetNoRowsAfterFilter",
                        "Không có nhân viên nào khớp bộ lọc tìm kiếm / bộ phận.",
                      )}
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {exportModalOpen ? (
        <PayrollRangeExcelExportModal
          open
          onDismiss={() => {
            if (!exportBusy) setExportModalOpen(false);
          }}
          onExport={handleExportFromModal}
          todayKey={monthRange.first}
          departmentsOnly
          monthTitle={monthTitle}
          departmentOptions={departmentOptions}
          initialSelectedDepartments={selectedDepartments}
          exporting={exportBusy}
          title={tlPage(
            "monthlyTimesheetExportModalTitle",
            "Xuất Excel bảng chấm công tháng",
          )}
          hint={tlPage(
            "monthlyTimesheetExportModalHint",
            "Chọn một hoặc nhiều bộ phận cần xuất. Không chọn = xuất tất cả bộ phận.",
          )}
          monthSectionLabel={tlPage("exportMonthSectionLabel", "Tháng xuất")}
          departmentLabel={tlPage("exportDepartmentLabel", "Bộ phận")}
          departmentHint={tlPage(
            "exportDepartmentHint",
            "Không chọn = xuất tất cả bộ phận",
          )}
          departmentAllLabel={tlPage("exportDepartmentAll", "Tất cả bộ phận")}
          departmentSelectedLabel={tlPage(
            "exportDepartmentSelected",
            "Đã chọn {{count}}/{{total}} bộ phận",
          )}
          selectAllDepartmentsLabel={tlPage(
            "exportDepartmentSelectAll",
            "Chọn tất cả",
          )}
          clearDepartmentsLabel={tlPage("exportDepartmentClear", "Bỏ chọn")}
          exportLabel={tlPage("exportRangeSubmit", "Xuất Excel")}
          cancelLabel={tlPage("exportRangeCancel", "Hủy")}
        />
      ) : null}
      {dayCellFormOpen ? (
        <AttendanceEmployeeFormModal
          open
          onClose={closeDayCellForm}
          initialRecord={dayCellFormInitial}
          selectedDate={dayCellFormDate}
          employees={
            dayCellFormEmployees.length > 0 ? dayCellFormEmployees : employees
          }
          user={user}
          userRole={userRole}
          userDepartments={userDepartments}
          onAlert={onAlert}
          onSaved={handleDayCellSaved}
          attendanceRootPath={attendanceRootPath}
          dayIsCompensatory={Boolean(
            dayCellFormDate &&
            chunkByDate.get(dayCellFormDate)?.isCompensatoryDay,
          )}
          dayIsOffDay={Boolean(
            dayCellFormDate && chunkByDate.get(dayCellFormDate)?.isOffDay,
          )}
          dayIsHolidayDay={Boolean(
            dayCellFormDate && chunkByDate.get(dayCellFormDate)?.isHolidayDay,
          )}
        />
      ) : null}
    </>,
    document.body,
  );
}
