import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  buildPayrollMonthDayCellFormRecord,
  buildBaseEmployeesForDay,
} from "@/domain/hr/buildPayrollDayFromRaw";
import {
  formatPayrollMonthWeekday3,
  matchesPayrollMonthRowFilter,
  parsePayrollMonthSortableStt,
  resolvePayrollMonthDayEmployee,
} from "@/features/payroll/timesheet/payrollMonthlyGridData";
import {
  isPayrollMonthlyTimesheetSundayLikeDay,
  payrollMonthlyTimesheetDayBodyBgClass,
  payrollMonthlyTimesheetDayHeaderBgClass,
} from "@/features/payroll/timesheet/payrollMonthlyTimesheetGridStyle";
import AttendanceEmployeeFormModal from "@/features/attendance/form/AttendanceEmployeeFormModal";
import { canEditPayrollMonthTimesheetGridCell } from "@/config/featurePermissions";
import PayrollMonthGridLoadingOverlay from "@/features/payroll/timesheet/PayrollMonthGridLoadingOverlay";
import PayrollDepartmentMultiSelect from "@/features/payroll/PayrollDepartmentMultiSelect";
import PayrollMonthNavigator from "@/features/payroll/timesheet/PayrollMonthNavigator";
import {
  buildPayrollMonthTimesheetFlagsById,
  matchesPayrollMonthTimesheetPresenceFilter,
  PAYROLL_TIMESHEET_PRESENCE_FILTER,
} from "@/features/payroll/timesheet/payrollMonthTimesheetFilters";
import {
  buildPayrollMonthGridOverlayCopy,
  usePayrollMonthModalScrollLock,
} from "@/features/payroll/timesheet/payrollMonthModalUi";
import { usePayrollMonthDayChunks } from "@/features/payroll/timesheet/usePayrollMonthDayChunks";
import { usePayrollMonthEmployeeIndex } from "@/features/payroll/timesheet/usePayrollMonthEmployeeIndex";
import {
  enumerateDateKeysInclusive,
  getFirstDayOfMonthKey,
  getLastDayOfMonthKey,
  parseLocalDateKey,
} from "@/utils/dateKey";
import "./payrollMonthlyTimeInOutModal.css";
import { useToastWhen } from "@/hooks/useToastWhen";
import Button from "@/components/ui/Button";
import ModalHeader from "@/components/ui/ModalHeader";
import {
  buttonClass,
  cx,
  fieldClass,
  modalSurfaceClass,
} from "@/components/ui/uiClasses";
import { LuClock, LuRefreshCw } from "react-icons/lu";
import { normalizeDepartmentKey } from "@/domain/hr/departmentKey";
import {
  STICKY_COL_WIDTHS,
  STICKY_COL_COUNT,
  DAY_COL_WIDTH,
  VIRTUAL_THRESHOLD,
  ZOOM_LEVELS,
  ZOOM_STORAGE_KEY,
  ZOOM_DEFAULT_IDX,
  pmTioStickyClass,
  ZOOM_CSS_OK,
  readStoredZoomIdx,
  stickyColStyle,
  dayColStyle,
  buildTimeInOutDayCells,
  TimeInOutEmployeeRow,
} from "@/features/payroll/timesheet/PayrollMonthlyTimeInOutRows";

/**
 * Lưới giờ vào / giờ ra cả tháng — layout tương tự bảng chấm công tháng (một ô/ngày: vào trên, ra dưới).
 */
export default function PayrollMonthlyTimeInOutModal({
  open,
  onClose,
  anchorDateKey,
  displayLocale = "vi-VN",
  tlPage,
  searchTerm = "",
  departmentFilter = "",
  payrollDepartmentOptions,
  onDepartmentFilterChange,
  normalizeDepartment = normalizeDepartmentKey,
  user = null,
  userRole = null,
  userDepartments = null,
  onAlert,
  employees = [],
  attendanceRootPath = "attendance",
}) {
  const [localNameFilter, setLocalNameFilter] = useState("");
  const [selectedDepartments, setSelectedDepartments] = useState([]);
  const [zoomIdx, setZoomIdx] = useState(readStoredZoomIdx);
  const tableBodyScrollRef = useRef(null);
  const [dayCellFormOpen, setDayCellFormOpen] = useState(false);
  const [dayCellFormDate, setDayCellFormDate] = useState("");
  const [dayCellFormRowId, setDayCellFormRowId] = useState("");
  const [dayCellFormInitial, setDayCellFormInitial] = useState(null);
  const [dayCellFormEmployees, setDayCellFormEmployees] = useState([]);
  const [viewMonthFirstKey, setViewMonthFirstKey] = useState(() =>
    getFirstDayOfMonthKey(anchorDateKey),
  );
  const [nightShiftFilter, setNightShiftFilter] = useState(
    PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL,
  );

  const monthRange = useMemo(() => {
    const first = getFirstDayOfMonthKey(viewMonthFirstKey);
    const last = getLastDayOfMonthKey(viewMonthFirstKey);
    const keys = enumerateDateKeysInclusive(first, last);
    return { first, last, keys };
  }, [viewMonthFirstKey]);

  const monthTitle = useMemo(() => {
    const d = parseLocalDateKey(monthRange.first);
    if (!d) return viewMonthFirstKey;
    return d.toLocaleDateString(displayLocale, {
      month: "long",
      year: "numeric",
    });
  }, [monthRange.first, viewMonthFirstKey, displayLocale]);

  useEffect(() => {
    if (!open) return;
    setViewMonthFirstKey(getFirstDayOfMonthKey(anchorDateKey));
  }, [open, anchorDateKey]);

  useEffect(() => {
    if (!open) return;
    setNightShiftFilter(PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL);
  }, [open, viewMonthFirstKey]);

  useEffect(() => {
    if (!open) return;
    setDayCellFormOpen(false);
    setDayCellFormDate("");
    setDayCellFormRowId("");
    setDayCellFormInitial(null);
    setDayCellFormEmployees([]);
  }, [open, viewMonthFirstKey]);

  useEffect(() => {
    if (!open) return;
    tableBodyScrollRef.current?.scrollTo({ top: 0, left: 0 });
  }, [open, viewMonthFirstKey]);

  useEffect(() => {
    if (!open) return;
    const initial = String(departmentFilter ?? "").trim();
    setSelectedDepartments(initial ? [initial] : []);
  }, [open, departmentFilter]);

  const zoom = ZOOM_LEVELS[zoomIdx];

  const bumpZoom = useCallback((delta) => {
    setZoomIdx((i) => {
      const n = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, i + delta));
      try {
        window.localStorage.setItem(ZOOM_STORAGE_KEY, String(n));
      } catch {
        /* ignore */
      }
      return n;
    });
  }, []);

  const resetZoom = useCallback(() => {
    setZoomIdx(ZOOM_DEFAULT_IDX);
    try {
      window.localStorage.setItem(ZOOM_STORAGE_KEY, String(ZOOM_DEFAULT_IDX));
    } catch {
      /* ignore */
    }
  }, []);

  const {
    displayDayChunks,
    loading,
    loadingMore,
    isGridBusy,
    isDisplayStale,
    error,
    loadMonth,
    patchDay,
  } = usePayrollMonthDayChunks({
    monthKeys: monthRange.keys,
    attendanceRootPath,
    tlPage,
    emptyMessageKey: "monthlyTimeInOutEmpty",
    errorMessageKey: "monthlyTimeInOutError",
  });
  useToastWhen(
    error &&
      error !==
        tlPage("monthlyTimeInOutEmpty", "Không có dữ liệu trong tháng này.")
      ? error
      : "",
  );

  useEffect(() => {
    if (!open) return;
    void loadMonth();
  }, [open, loadMonth]);

  usePayrollMonthModalScrollLock(open);

  useEffect(() => {
    if (open) return;
    setDayCellFormOpen(false);
    setDayCellFormDate("");
    setDayCellFormRowId("");
    setDayCellFormInitial(null);
    setDayCellFormEmployees([]);
  }, [open]);

  const { sortedIds, repById, chunkByDate } =
    usePayrollMonthEmployeeIndex(displayDayChunks);

  const gridOverlayCopy = useMemo(
    () =>
      buildPayrollMonthGridOverlayCopy({
        tlPage,
        loadingMore,
        isDisplayStale,
      }),
    [tlPage, loadingMore, isDisplayStale],
  );

  const effectiveSearchTerm = localNameFilter || searchTerm || "";
  const needsNightShiftFlags =
    nightShiftFilter !== PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL;

  const nightShiftFlagsById = useMemo(() => {
    if (!needsNightShiftFlags) return null;
    return buildPayrollMonthTimesheetFlagsById({
      monthKeys: monthRange.keys,
      chunkByDate,
      sortedIds,
      repById,
      resolveWorkHours: false,
    });
  }, [needsNightShiftFlags, monthRange.keys, chunkByDate, sortedIds, repById]);

  const filteredIds = useMemo(() => {
    return sortedIds
      .filter((id) => {
        const rep = repById.get(id);
        if (
          !rep ||
          !matchesPayrollMonthRowFilter(rep, {
            searchTerm: effectiveSearchTerm,
            departmentFilters: selectedDepartments,
            normalizeDepartment,
          })
        ) {
          return false;
        }
        if (needsNightShiftFlags) {
          return matchesPayrollMonthTimesheetPresenceFilter(
            nightShiftFlagsById?.get(id),
            { nightShiftFilter },
          );
        }
        return true;
      })
      .sort((a, b) => {
        const aRep = repById.get(a);
        const bRep = repById.get(b);
        return (
          parsePayrollMonthSortableStt(aRep?.stt) -
          parsePayrollMonthSortableStt(bRep?.stt)
        );
      });
  }, [
    sortedIds,
    repById,
    effectiveSearchTerm,
    selectedDepartments,
    normalizeDepartment,
    needsNightShiftFlags,
    nightShiftFlagsById,
    nightShiftFilter,
  ]);

  const monthDayMeta = useMemo(
    () =>
      monthRange.keys.map((dateKey) => {
        const parsedDate = parseLocalDateKey(dateKey);
        const chunk = chunkByDate.get(dateKey);
        return {
          dateKey,
          parsedDate,
          dayOfMonth: parsedDate ? parsedDate.getDate() : "",
          weekdayLabel: formatPayrollMonthWeekday3(parsedDate),
          isSundayLike: isPayrollMonthlyTimesheetSundayLikeDay(
            parsedDate,
            chunk,
          ),
          chunk,
          headerBg: payrollMonthlyTimesheetDayHeaderBgClass(parsedDate, chunk),
          bodyBg: payrollMonthlyTimesheetDayBodyBgClass(parsedDate, chunk),
        };
      }),
    [monthRange.keys, chunkByDate],
  );

  const dayCellsById = useMemo(() => {
    const m = new Map();
    for (const rowId of filteredIds) {
      m.set(
        rowId,
        buildTimeInOutDayCells({
          monthDayMeta,
          rep: repById.get(rowId),
          rowId,
        }),
      );
    }
    return m;
  }, [filteredIds, monthDayMeta, repById]);

  const openDayCellForm = useCallback(
    (dateKey, rowId, dayEmps, formInitial) => {
      setDayCellFormEmployees(dayEmps);
      setDayCellFormDate(dateKey);
      setDayCellFormRowId(rowId ?? "");
      setDayCellFormInitial(formInitial);
      setDayCellFormOpen(true);
    },
    [],
  );

  const handleDayCellSaved = useCallback(
    async (payload) => {
      setDayCellFormOpen(false);
      const dateKey =
        typeof payload === "string"
          ? payload
          : (payload?.dateKey ?? dayCellFormDate);
      if (!dateKey) {
        void loadMonth();
        return;
      }
      await patchDay(dateKey, {
        dayRaw: typeof payload === "object" ? payload?.dayRaw : null,
        firebaseKey:
          typeof payload === "object" ? payload?.firebaseKey : undefined,
        persistedNode:
          typeof payload === "object" ? payload?.persistedNode : undefined,
        affectedRowIds: dayCellFormRowId ? [dayCellFormRowId] : [],
      });
    },
    [patchDay, loadMonth, dayCellFormDate, dayCellFormRowId],
  );

  const openDayCellEditor = useCallback(
    (dateKey, rowId) => {
      if (!user) {
        onAlert?.({
          show: true,
          type: "error",
          message: tlPage(
            "monthlyTimesheetLoginToEdit",
            "Đăng nhập để chỉnh sửa điểm danh.",
          ),
        });
        return;
      }
      const ch = chunkByDate.get(dateKey);
      if (!ch) return;
      const rep = repById.get(rowId);
      if (!rep) return;
      const dayEmp = resolvePayrollMonthDayEmployee(ch, rowId, rep);
      const baseEmps = buildBaseEmployeesForDay(ch);
      const dayEmps =
        baseEmps.length > 0
          ? baseEmps
          : Array.isArray(ch.employees)
            ? ch.employees
            : [];
      const formInitial = buildPayrollMonthDayCellFormRecord({
        chunk: ch,
        rowId,
        rep,
        dayEmp,
      });
      const canEditCell = canEditPayrollMonthTimesheetGridCell({
        loading: false,
        user,
        rep,
        rowDayEmp: dayEmp,
        userRole,
        userDepartments,
      });
      if (!canEditCell) {
        onAlert?.({
          show: true,
          type: "error",
          message: dayEmp
            ? tlPage(
                "monthlyTimesheetNoEditPermission",
                "Bạn không có quyền sửa nhân viên này.",
              )
            : tlPage(
                "monthlyTimesheetNoAddPermission",
                "Bạn không có quyền thêm điểm danh cho bộ phận này.",
              ),
        });
        return;
      }
      openDayCellForm(dateKey, rowId, dayEmps, formInitial);
    },
    [
      user,
      chunkByDate,
      repById,
      userRole,
      userDepartments,
      onAlert,
      tlPage,
      openDayCellForm,
    ],
  );

  const departmentOptions = useMemo(() => {
    if (payrollDepartmentOptions?.length) return payrollDepartmentOptions;
    const set = new Set();
    for (const id of sortedIds) {
      const rep = repById.get(id);
      const d = String(rep?.boPhan ?? "").trim();
      if (d) set.add(d);
      for (const dept of rep?.boPhanAll ?? []) {
        const t = String(dept ?? "").trim();
        if (t) set.add(t);
      }
    }
    return [...set].sort((a, b) => a.localeCompare(b, "vi"));
  }, [sortedIds, repById, payrollDepartmentOptions]);

  const shouldVirtualize = filteredIds.length >= VIRTUAL_THRESHOLD;
  const rowVirtualizer = useVirtualizer({
    count: shouldVirtualize ? filteredIds.length : 0,
    getScrollElement: () => tableBodyScrollRef.current,
    estimateSize: () => 44 * (ZOOM_CSS_OK ? zoom : 1),
    overscan: 4,
  });

  const stickyTotal = STICKY_COL_WIDTHS.reduce((a, b) => a + b, 0);
  const dayColCount = monthRange.keys.length;
  const tableWidth = stickyTotal + dayColCount * DAY_COL_WIDTH;
  const modalWidth = tableWidth + 48;

  const tableColGroup = useMemo(
    () => (
      <colgroup>
        {STICKY_COL_WIDTHS.map((w, i) => (
          <col key={`sticky-col-${i}`} style={{ width: w, minWidth: w }} />
        ))}
        {monthRange.keys.map((dateKey) => (
          <col
            key={dateKey}
            style={{ width: DAY_COL_WIDTH, minWidth: DAY_COL_WIDTH }}
          />
        ))}
      </colgroup>
    ),
    [monthRange.keys],
  );

  const virtualItems = shouldVirtualize ? rowVirtualizer.getVirtualItems() : [];
  const tbodyPadTop =
    shouldVirtualize && virtualItems.length > 0 ? virtualItems[0].start : 0;
  const tbodyPadBottom =
    shouldVirtualize && virtualItems.length > 0
      ? rowVirtualizer.getTotalSize() -
        virtualItems[virtualItems.length - 1].end
      : 0;

  if (!open) return null;

  return createPortal(
    <>
      <div
        className="fixed inset-0 flex flex-col overflow-hidden overscroll-none bg-slate-900/55 p-2 backdrop-blur-sm motion-safe:animate-backdropIn sm:p-4"
        style={{ zIndex: "var(--z-modal-backdrop, 1200)" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="payroll-monthly-time-in-out-title"
      >
        <div
          className={cx(
            "mx-auto flex w-full flex-col overflow-hidden",
            modalSurfaceClass,
          )}
          style={{
            maxWidth: `min(calc(100vw - 1rem), ${modalWidth}px)`,
            maxHeight: "calc(100vh - 1rem)",
          }}
        >
          <ModalHeader
            emphasis="solid"
            title={`${tlPage("monthlyTimeInOutTitle", "Giờ vào / ra tháng")} (${monthTitle})`}
            titleId="payroll-monthly-time-in-out-title"
            icon={LuClock}
            onClose={onClose}
            actions={
              <Button
                size="sm"
                variant="ghost"
                icon={LuRefreshCw}
                onClick={() => void loadMonth()}
                disabled={loading}
              >
                {tlPage("monthlyTimesheetReload", "Tải lại")}
              </Button>
            }
          />

          <div className="min-h-0 flex flex-1 flex-col p-2 sm:p-3">
            <div className="pm-tio-toolbar mb-2">
              <div className="mr-auto flex shrink-0 flex-wrap items-center gap-2">
                <PayrollMonthNavigator
                  monthFirstKey={monthRange.first}
                  onMonthFirstKeyChange={setViewMonthFirstKey}
                  disabled={loading && !displayDayChunks.length}
                  tlPage={tlPage}
                />
              </div>
              <div className="pm-tio-filters">
                <input
                  type="text"
                  value={localNameFilter}
                  onChange={(e) => setLocalNameFilter(e.target.value)}
                  placeholder={tlPage(
                    "monthlyTimesheetFilterNamePlaceholder",
                    "Lọc theo tên / MNV / bộ phận",
                  )}
                  className={cx(
                    "pm-tio-filter-input pm-tio-filter-input--search",
                    fieldClass({ size: "sm", inline: true }),
                  )}
                />
                <PayrollDepartmentMultiSelect
                  options={departmentOptions}
                  selected={selectedDepartments}
                  onChange={setSelectedDepartments}
                  disabled={isGridBusy}
                  className="pm-tio-dept-select"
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
                <label
                  className="pm-tio-filter-inline"
                  title={tlPage(
                    "monthlyTimeInOutFilterNightShiftHint",
                    "Lọc nhân viên có ca đêm trong tháng đang xem",
                  )}
                >
                  <span className="pm-tio-filter-inline-label">
                    {tlPage("monthlyTimeInOutFilterNightShift", "Ca đêm")}
                  </span>
                  <select
                    value={nightShiftFilter}
                    onChange={(e) => setNightShiftFilter(e.target.value)}
                    disabled={isGridBusy}
                    aria-label={tlPage(
                      "monthlyTimeInOutFilterNightShift",
                      "Ca đêm",
                    )}
                    className={cx(
                      "pm-tio-filter-input pm-tio-filter-input--night-shift",
                      fieldClass({ size: "sm", inline: true }),
                    )}
                  >
                    <option value={PAYROLL_TIMESHEET_PRESENCE_FILTER.ALL}>
                      {tlPage("monthlyTimesheetFilterAll", "Tất cả")}
                    </option>
                    <option value={PAYROLL_TIMESHEET_PRESENCE_FILTER.WITH}>
                      {tlPage("monthlyTimesheetFilterWith", "Có")}
                    </option>
                    <option value={PAYROLL_TIMESHEET_PRESENCE_FILTER.WITHOUT}>
                      {tlPage("monthlyTimesheetFilterWithout", "Không")}
                    </option>
                  </select>
                </label>
                {ZOOM_CSS_OK ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => bumpZoom(-1)}
                      disabled={zoomIdx <= 0}
                      className={buttonClass({ size: "sm" })}
                      title={tlPage("monthlyTimesheetZoomOut", "Thu nhỏ")}
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => bumpZoom(1)}
                      disabled={zoomIdx >= ZOOM_LEVELS.length - 1}
                      className={buttonClass({ size: "sm" })}
                      title={tlPage("monthlyTimesheetZoomIn", "Phóng to")}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={resetZoom}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold"
                    >
                      {tlPage("monthlyTimesheetZoomReset", "Mặc định")}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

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
                  "monthlyTimeInOutEmpty",
                  "Không có dữ liệu trong tháng này.",
                )}
              </p>
            ) : (
              <div
                ref={tableBodyScrollRef}
                className="pm-tio-scroll relative min-h-0 flex-1 overflow-auto rounded-lg bg-white shadow-inner dark:bg-slate-950"
                style={
                  ZOOM_CSS_OK
                    ? { zoom }
                    : {
                        transform: `scale(${zoom})`,
                        transformOrigin: "top left",
                      }
                }
              >
                <PayrollMonthGridLoadingOverlay
                  active={isGridBusy && displayDayChunks.length > 0}
                  message={gridOverlayCopy.message}
                  subtitle={gridOverlayCopy.subtitle}
                />
                <div className="pm-tio-table-wrap inline-block min-w-full align-middle">
                  <table
                    className="pm-tio-table border-collapse text-left text-slate-900 dark:text-slate-100"
                    style={{ width: tableWidth, minWidth: tableWidth }}
                  >
                    {tableColGroup}
                    <thead className="sticky top-0 z-[130] shadow-sm">
                      <tr>
                        <th
                          rowSpan={2}
                          style={stickyColStyle(0)}
                          className={`${pmTioStickyClass()} bg-slate-100 px-1.5 py-2 text-center text-[10px] font-extrabold text-slate-800 dark:bg-slate-800 dark:text-slate-100`}
                        >
                          {tlPage("monthlyTimesheetColStt", "STT")}
                        </th>
                        <th
                          rowSpan={2}
                          style={stickyColStyle(1)}
                          className={`${pmTioStickyClass()} bg-slate-100 px-2 py-2 text-[10px] font-extrabold text-slate-800 dark:bg-slate-800 dark:text-slate-100`}
                        >
                          {tlPage("monthlyTimesheetColName", "Họ và tên")}
                        </th>
                        <th
                          rowSpan={2}
                          style={stickyColStyle(2)}
                          className={`${pmTioStickyClass()} bg-slate-100 px-1 py-2 text-center text-[10px] font-extrabold text-slate-800 dark:bg-slate-800 dark:text-slate-100`}
                        >
                          {tlPage("monthlyTimesheetColMnv", "MNV")}
                        </th>
                        <th
                          rowSpan={2}
                          style={stickyColStyle(3)}
                          className={`${pmTioStickyClass()} bg-slate-100 px-1 py-2 text-center text-[10px] font-extrabold text-slate-800 dark:bg-slate-800 dark:text-slate-100`}
                        >
                          {tlPage("monthlyTimesheetColDeptCode", "Mã BP")}
                        </th>
                        <th
                          rowSpan={2}
                          style={stickyColStyle(4)}
                          className={`${pmTioStickyClass()} bg-slate-100 px-1 py-2 text-center text-[10px] font-extrabold text-slate-800 dark:bg-slate-800 dark:text-slate-100`}
                        >
                          {tlPage("monthlyTimesheetColDept", "BP")}
                        </th>
                        <th
                          colSpan={monthRange.keys.length}
                          className="pm-tio-cell bg-brand-50 px-2 py-1.5 text-center text-[10px] font-extrabold text-brand-800 dark:bg-brand-800/40 dark:text-brand-100"
                        >
                          {tlPage(
                            "monthlyTimesheetDaysInMonth",
                            "Ngày trong tháng",
                          )}
                        </th>
                      </tr>
                      <tr>
                        {monthDayMeta.map((d) => {
                          return (
                            <th
                              key={d.dateKey}
                              style={dayColStyle()}
                              className={`pm-tio-cell px-1 py-1.5 text-center ${d.headerBg}`}
                            >
                              <div className="pm-tio-header-day">
                                {String(d.dayOfMonth).padStart(2, "0")}
                              </div>
                              <div
                                className={`pm-tio-header-wd ${d.isSundayLike ? "pm-tio-header-wd--sun" : ""}`}
                              >
                                {d.weekdayLabel}
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {shouldVirtualize ? (
                        <>
                          {tbodyPadTop > 0 ? (
                            <tr>
                              <td
                                colSpan={STICKY_COL_COUNT + dayColCount}
                                style={{
                                  height: tbodyPadTop,
                                  padding: 0,
                                  border: 0,
                                }}
                              />
                            </tr>
                          ) : null}
                          {virtualItems.map((vi) => {
                            const rowId = filteredIds[vi.index];
                            const rep = repById.get(rowId);
                            if (!rep) return null;
                            return (
                              <TimeInOutEmployeeRow
                                key={rowId}
                                rowId={rowId}
                                empBlockIdx={vi.index}
                                rep={rep}
                                dayCells={dayCellsById.get(rowId) ?? []}
                                loading={loading}
                                user={user}
                                userRole={userRole}
                                userDepartments={userDepartments}
                                openDayCellEditor={openDayCellEditor}
                                tlPage={tlPage}
                              />
                            );
                          })}
                          {tbodyPadBottom > 0 ? (
                            <tr>
                              <td
                                colSpan={STICKY_COL_COUNT + dayColCount}
                                style={{
                                  height: tbodyPadBottom,
                                  padding: 0,
                                  border: 0,
                                }}
                              />
                            </tr>
                          ) : null}
                        </>
                      ) : (
                        filteredIds.map((rowId, idx) => {
                          const rep = repById.get(rowId);
                          if (!rep) return null;
                          return (
                            <TimeInOutEmployeeRow
                              key={rowId}
                              rowId={rowId}
                              empBlockIdx={idx}
                              rep={rep}
                              dayCells={dayCellsById.get(rowId) ?? []}
                              loading={loading}
                              user={user}
                              userRole={userRole}
                              userDepartments={userDepartments}
                              openDayCellEditor={openDayCellEditor}
                              tlPage={tlPage}
                            />
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                {filteredIds.length === 0 && !isGridBusy ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    {tlPage(
                      "monthlyTimesheetNoRowsAfterFilter",
                      "Không có nhân viên phù hợp bộ lọc.",
                    )}
                  </p>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>

      <AttendanceEmployeeFormModal
        open={dayCellFormOpen}
        onClose={() => setDayCellFormOpen(false)}
        initialRecord={dayCellFormInitial}
        selectedDate={dayCellFormDate}
        employees={
          dayCellFormEmployees.length ? dayCellFormEmployees : employees
        }
        user={user}
        userRole={userRole}
        userDepartments={userDepartments}
        onAlert={onAlert}
        onSaved={handleDayCellSaved}
        dayIsCompensatory={
          chunkByDate.get(dayCellFormDate)?.isCompensatoryDay ?? false
        }
        dayIsOffDay={chunkByDate.get(dayCellFormDate)?.isOffDay ?? false}
        dayIsHolidayDay={
          chunkByDate.get(dayCellFormDate)?.isHolidayDay ?? false
        }
        attendanceRootPath={attendanceRootPath}
      />
    </>,
    document.body,
  );
}
