import { memo } from "react";
import { pickPayrollEmployeeJoinDate } from "@/domain/hr/payrollEmployeeFields";
import { resolvePayrollMonthDayEmployee } from "@/features/payroll/timesheet/payrollMonthlyGridData";
import { isPayrollMonthDayCellBeforeJoinWithoutAttendance } from "@/features/payroll/timesheet/payrollMonthlyRuleSummary";
import { payrollMonthMainRowDashMark } from "@/domain/hr/dayMeta";
import { isNightShiftCaLamViec } from "@/domain/hr/workingHours";
import {
  formatAttendanceLeaveTypeColumnForEmployee,
  formatAttendanceTimeInColumnDisplay,
  getAttendanceLeaveTypeCompactBadgeClassName,
  getAttendanceLeaveTypeEmphasisBadgeClassName,
  getAttendanceLeaveTypeEmphasisCellClassName,
  isAttendanceGioVaoClockTime,
} from "@/domain/hr/gioVaoTypeOptions";
import { pickAttendanceEmployeeDayFields } from "@/domain/hr/employeeFields";
import { canEditPayrollMonthTimesheetGridCell } from "@/config/featurePermissions";

/**
 * Hằng số, helper và các hàng/ô của lưới giờ vào/ra tháng — tách từ PayrollMonthlyTimeInOutModal.
 */
const STICKY_COL_WIDTHS = [42, 200, 80, 56, 72];
const STICKY_COL_COUNT = STICKY_COL_WIDTHS.length;
const DAY_COL_WIDTH = 72;
const VIRTUAL_THRESHOLD = 18;
const ZOOM_LEVELS = [0.78, 0.85, 1, 1.15, 1.35];
const ZOOM_STORAGE_KEY = "payrollMonthlyTimeInOutZoomIdx";
const ZOOM_DEFAULT_IDX = ZOOM_LEVELS.indexOf(1);

const DAY_CELL_INTERACTIVE =
  "cursor-pointer ring-inset hover:ring-2 hover:ring-brand-500/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:ring-brand-500/50";

/** Một class viền duy nhất — chi tiết trong CSS (`pm-tio-cell`). */
function pmTioStickyClass() {
  return "pm-tio-cell pm-tio-sticky-cell";
}

function pmTioDayCellClass(extra = "") {
  return ["pm-tio-cell", "pm-tio-day-cell", extra].filter(Boolean).join(" ");
}

function timesheetZoomCssSupported() {
  return (
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("zoom", "1")
  );
}

const ZOOM_CSS_OK = timesheetZoomCssSupported();

function readStoredZoomIdx() {
  if (!ZOOM_CSS_OK) return ZOOM_DEFAULT_IDX;
  if (typeof window === "undefined") return ZOOM_DEFAULT_IDX;
  try {
    const raw = window.localStorage.getItem(ZOOM_STORAGE_KEY);
    const n = Number.parseInt(raw, 10);
    if (Number.isFinite(n) && n >= 0 && n < ZOOM_LEVELS.length) return n;
  } catch {
    /* ignore */
  }
  return ZOOM_DEFAULT_IDX;
}

function stickyColStyle(colIndex) {
  let left = 0;
  for (let i = 0; i < colIndex; i++) left += STICKY_COL_WIDTHS[i];
  const w = STICKY_COL_WIDTHS[colIndex];
  return {
    position: "sticky",
    left,
    zIndex: 120 - colIndex,
    width: w,
    minWidth: w,
    maxWidth: w,
    boxSizing: "border-box",
    backgroundClip: "padding-box",
    transform: "translateZ(0)",
  };
}

function TimeInOutTimeGrid({
  timeInDisp,
  timeOutDisp,
  tlPage,
  isNightShift = false,
}) {
  const inLabel = tlPage("monthlyTimeInOutLegendIn", "Vào");
  const outLabel = tlPage("timeOutShortLabel", "Ra");
  const inEmpty = timeInDisp === "—";
  const outEmpty = timeOutDisp === "—";
  const nightFilled = isNightShift ? " pm-tio-time-value--night" : "";
  return (
    <div className="pm-tio-time-grid">
      <span className="pm-tio-time-label pm-tio-time-label--in">{inLabel}</span>
      <span
        className={`pm-tio-time-value ${inEmpty ? "pm-tio-time-value--empty" : `pm-tio-time-value--filled${nightFilled}`}`}
      >
        {timeInDisp}
      </span>
      <span className="pm-tio-time-label pm-tio-time-label--out">
        {outLabel}
      </span>
      <span
        className={`pm-tio-time-value ${outEmpty ? "pm-tio-time-value--empty" : `pm-tio-time-value--filled${nightFilled}`}`}
      >
        {timeOutDisp}
      </span>
    </div>
  );
}

function dayColStyle() {
  return {
    width: DAY_COL_WIDTH,
    minWidth: DAY_COL_WIDTH,
    maxWidth: DAY_COL_WIDTH,
    boxSizing: "border-box",
  };
}

function formatTimeOutDisplay(raw) {
  const s = String(raw ?? "").trim();
  return s || "—";
}

function buildTimeInOutDayCells({ monthDayMeta, rep, rowId }) {
  return monthDayMeta.map(({ dateKey, chunk, bodyBg }) => {
    if (!chunk) {
      return { dateKey, chunk, baseBg: bodyBg, beforeJoin: false, emp: null };
    }
    const emp = resolvePayrollMonthDayEmployee(chunk, rowId, rep);
    const beforeJoin = isPayrollMonthDayCellBeforeJoinWithoutAttendance(
      dateKey,
      pickPayrollEmployeeJoinDate(rep),
      emp,
    );
    if (beforeJoin) {
      return { dateKey, chunk, baseBg: bodyBg, beforeJoin, emp: null };
    }
    return { dateKey, chunk, baseBg: bodyBg, beforeJoin: false, emp };
  });
}

const TimeInOutDayCell = memo(function TimeInOutDayCell({
  dayCell,
  rowId,
  rep,
  loading,
  user,
  userRole,
  userDepartments,
  openDayCellEditor,
  tlPage,
}) {
  const cellStyle = dayColStyle();
  const dayCellClass = (extra = "") => pmTioDayCellClass(extra);

  if (dayCell.beforeJoin) {
    return (
      <td
        style={cellStyle}
        className={dayCellClass(`text-center text-slate-300 ${dayCell.baseBg}`)}
      >
        {" "}
      </td>
    );
  }

  if (!dayCell.chunk) {
    return (
      <td
        style={cellStyle}
        className={dayCellClass(`text-center text-slate-400 ${dayCell.baseBg}`)}
      >
        {" "}
      </td>
    );
  }

  const canOpen = canEditPayrollMonthTimesheetGridCell({
    loading,
    user,
    rep,
    rowDayEmp: dayCell.emp,
    userRole,
    userDepartments,
  });

  const interactClass = canOpen ? DAY_CELL_INTERACTIVE : "";
  const interactProps = canOpen
    ? {
        role: "button",
        tabIndex: 0,
        title: tlPage(
          "monthlyTimeInOutCellEditHint",
          "Bấm để sửa giờ vào/ra ngày này.",
        ),
        onClick: (e) => {
          e.preventDefault();
          openDayCellEditor(dayCell.dateKey, rowId);
        },
        onKeyDown: (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openDayCellEditor(dayCell.dateKey, rowId);
          }
        },
      }
    : {};

  if (!dayCell.emp) {
    const dayCode = payrollMonthMainRowDashMark(dayCell.chunk, null);
    return (
      <td
        style={cellStyle}
        className={dayCellClass(
          `text-center align-middle text-[11px] font-extrabold tracking-wide text-slate-800 dark:text-slate-100 ${dayCell.baseBg} ${interactClass}`,
        )}
        {...interactProps}
      >
        {dayCode}
      </td>
    );
  }

  const fields = pickAttendanceEmployeeDayFields(dayCell.emp);
  const timeInRaw = String(fields.timeIn ?? "").trim();
  const timeOutRaw = String(fields.timeOut ?? "").trim();
  const leaveShort = formatAttendanceLeaveTypeColumnForEmployee(dayCell.emp);
  const leaveRaw = String(fields.leaveType ?? "").trim();

  if (leaveShort && !isAttendanceGioVaoClockTime(timeInRaw)) {
    return (
      <td
        style={cellStyle}
        className={dayCellClass(
          `pm-tio-leave-cell align-middle ${getAttendanceLeaveTypeEmphasisCellClassName(leaveRaw)} ${interactClass}`,
        )}
        {...interactProps}
      >
        <div className="pm-tio-leave-wrap">
          <span
            className={`pm-tio-leave-badge ${getAttendanceLeaveTypeEmphasisBadgeClassName(leaveRaw)} ${getAttendanceLeaveTypeCompactBadgeClassName(leaveShort)}`}
            title={leaveRaw}
          >
            {leaveShort}
          </span>
        </div>
      </td>
    );
  }

  const timeInDisp = timeInRaw
    ? formatAttendanceTimeInColumnDisplay(timeInRaw)
    : "—";
  const timeOutDisp = formatTimeOutDisplay(timeOutRaw);
  const isNightShift = isNightShiftCaLamViec(fields.shiftCode);

  return (
    <td
      style={cellStyle}
      className={dayCellClass(
        `align-middle ${dayCell.baseBg} ${interactClass}`,
      )}
      {...interactProps}
    >
      <TimeInOutTimeGrid
        timeInDisp={timeInDisp}
        timeOutDisp={timeOutDisp}
        tlPage={tlPage}
        isNightShift={isNightShift}
      />
    </td>
  );
});

const TimeInOutEmployeeRow = memo(function TimeInOutEmployeeRow({
  rowId,
  empBlockIdx,
  rep,
  dayCells,
  loading,
  user,
  userRole,
  userDepartments,
  openDayCellEditor,
  tlPage,
}) {
  const sttDisp = empBlockIdx + 1;
  const rowBg =
    empBlockIdx % 2 === 0
      ? "bg-white dark:bg-slate-900"
      : "bg-[color:var(--table-row-stripe)]";
  return (
    <tr className={rowBg}>
      <td
        style={stickyColStyle(0)}
        className={`${pmTioStickyClass()} py-1.5 px-1.5 text-center text-[11px] font-extrabold tabular-nums text-slate-900 dark:text-slate-100 ${rowBg}`}
      >
        {sttDisp}
      </td>
      <td
        style={stickyColStyle(1)}
        className={`${pmTioStickyClass()} py-1.5 px-2 text-[11px] font-bold leading-tight text-slate-900 dark:text-slate-100 ${rowBg} truncate`}
        title={rep.hoVaTen || ""}
      >
        {rep.hoVaTen || "—"}
      </td>
      <td
        style={stickyColStyle(2)}
        className={`${pmTioStickyClass()} py-1.5 px-1 text-center text-[11px] font-bold tabular-nums text-slate-900 dark:text-slate-100 ${rowBg}`}
      >
        {rep.mnv || "—"}
      </td>
      <td
        style={stickyColStyle(3)}
        className={`${pmTioStickyClass()} py-1.5 px-1 text-center text-[10px] font-extrabold tabular-nums text-slate-800 dark:text-slate-100 ${rowBg}`}
        title={rep.maBoPhan || ""}
      >
        {rep.maBoPhan ? String(rep.maBoPhan).trim() : "—"}
      </td>
      <td
        style={stickyColStyle(4)}
        className={`${pmTioStickyClass()} py-1.5 px-1 text-center text-[10px] font-bold leading-snug text-slate-700 dark:text-slate-200 ${rowBg}`}
        title={rep.boPhan || ""}
      >
        {rep.boPhan || "—"}
      </td>
      {dayCells.map((dayCell) => (
        <TimeInOutDayCell
          key={dayCell.dateKey}
          dayCell={dayCell}
          rowId={rowId}
          rep={rep}
          loading={loading}
          user={user}
          userRole={userRole}
          userDepartments={userDepartments}
          openDayCellEditor={openDayCellEditor}
          tlPage={tlPage}
        />
      ))}
    </tr>
  );
});

export {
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
};
