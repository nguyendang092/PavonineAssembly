/**
 * Dòng nhân viên + hằng số / style ô của "Bảng chấm công tháng" — tách khỏi
 * `PayrollMonthlyTimesheetModal.jsx` để file modal chỉ còn luồng dữ liệu và khung.
 */
import { memo, useMemo } from "react";
import {
  isPayrollMonthChunkFetchError,
  resolvePayrollMonthDayEmployee,
} from "@/features/payroll/timesheet/payrollMonthlyGridData";
import {
  formatCoeffHoursForDisplay,
  formatPayrollMonthlyCoeffSubrowDayCell,
  getPayrollMonthlyCoeffHoursMap,
  getPayrollMonthlyMainRowCell,
  PAYROLL_MONTHLY_SUBROWS,
} from "@/features/payroll/timesheet/payrollMonthlyCoefficientBuckets";
import { pickPayrollEmployeeJoinDate } from "@/domain/hr/payrollEmployeeFields";
import { payrollOtDayParamsFromMonthChunkEmp } from "@/features/payroll/payrollOtDayParams";
import {
  buildMonthlyDetailMatrixForEmployee,
  isPayrollMonthDayCellBeforeJoinWithoutAttendance,
} from "@/features/payroll/timesheet/payrollMonthlyRuleSummary";
import {
  PAYROLL_MONTHLY_DETAIL_COL_WIDTH_PX,
  resolveMonthlyDetailGroupAndCol,
} from "@/features/payroll/timesheet/payrollMonthlyTimesheetLayout";
import { EMPTY_PAYROLL_MONTHLY_ANNUAL_LEAVE_COLS } from "@/features/payroll/timesheet/payrollMonthlyTimesheetAnnualLeaveCols";
import { payrollMonthlyTimesheetDetailGroupBodyClass } from "@/features/payroll/timesheet/payrollMonthlyTimesheetGridStyle";
import { LuTriangleAlert } from "react-icons/lu";
import { payrollMonthMainRowDashMark } from "@/domain/hr/dayMeta";
import {
  getAttendanceLeaveTypeCompactBadgeClassName,
  getAttendanceLeaveTypeEmphasisBadgeClassName,
  getAttendanceLeaveTypeEmphasisCellClassName,
} from "@/domain/hr/gioVaoTypeOptions";
import { canEditPayrollMonthTimesheetGridCell } from "@/config/featurePermissions";

/** Cột cố định trái: STT, Họ tên, MNV, BP, Hệ số TC [px]. */
export const STICKY_COL_WIDTHS = [36, 200, 72, 56, 80, 64];
export const MONTH_DAY_COL_WIDTH = 42;

/** Chiều cao scroll mỗi khối NV (N dòng × ô ngày) — khớp `.pm-ts-data-cell`. */
export function payrollMonthlyEmpBlockScrollHeight(zoom = 1) {
  return PAYROLL_MONTHLY_SUBROWS.length * MONTH_DAY_COL_WIDTH * zoom;
}
/** Dưới ngưỡng này render đủ dòng; từ ngưỡng trở lên ảo hóa theo khối NV để tránh OOM. */
export const MONTHLY_TIMESHEET_VIRTUAL_THRESHOLD = 8;
export const MONTHLY_TIMESHEET_VIRTUAL_OVERSCAN = 2;
export const MONTH_HEADER_ROW_TOPS_DEFAULT = {
  row1: 0,
  row2: 28,
  row3: 76,
};

/** Thu/phóng lưới: `zoom` trên khối bảng (ảnh hưởng cả sticky header / ảo hóa). */
export const TIMESHEET_ZOOM_LEVELS = [0.78, 0.85, 1, 1.15, 1.35];
export const TIMESHEET_ZOOM_STORAGE_KEY = "payrollMonthlyTimesheetZoomIdx";
export const TIMESHEET_ZOOM_DEFAULT_IDX = TIMESHEET_ZOOM_LEVELS.indexOf(1);

function timesheetZoomCssSupported() {
  return (
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("zoom", "1")
  );
}

export const TIMESHEET_ZOOM_CSS_OK = timesheetZoomCssSupported();

export function readStoredTimesheetZoomIdx() {
  if (!TIMESHEET_ZOOM_CSS_OK) return TIMESHEET_ZOOM_DEFAULT_IDX;
  if (typeof window === "undefined") return TIMESHEET_ZOOM_DEFAULT_IDX;
  try {
    const raw = window.localStorage.getItem(TIMESHEET_ZOOM_STORAGE_KEY);
    const n = Number.parseInt(raw, 10);
    if (Number.isFinite(n) && n >= 0 && n < TIMESHEET_ZOOM_LEVELS.length) {
      return n;
    }
  } catch {
    /* ignore */
  }
  return TIMESHEET_ZOOM_DEFAULT_IDX;
}

/** Ô ngày trên lưới tháng — bấm mở form điểm danh (khi có quyền). */
const MONTH_DAY_CELL_INTERACTIVE =
  "cursor-pointer hover:bg-brand-100/75 dark:hover:bg-brand-800/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500";

export const STICKY_TH_BASE_CLASS =
  "relative border border-r-0 !border-solid border-[1px] border-slate-400 !bg-slate-100 bg-clip-padding px-1.5 py-1.5 text-left font-bold text-slate-900 dark:border-slate-500 dark:!bg-slate-800 dark:text-slate-100";
const STICKY_TD_BASE_CLASS =
  "relative border border-r-0 !border-solid border-[1px] border-slate-300 !bg-white bg-clip-padding px-1.5 py-1 align-middle font-medium text-slate-900 dark:border-slate-700 dark:!bg-slate-900 dark:text-slate-100";
export const STRONG_BORDER_CLASS = "!border-2 !border-black !border-solid";
const STRONG_BORDER_BOTTOM_CLASS = "!border-b-2 !border-b-black !border-solid";
export const STRONG_BORDER_LEFT_CLASS =
  "!border-l-2 !border-l-black !border-solid";
export const THIN_HEAD_BORDER_CLASS =
  "border !border-solid border-[1px] border-slate-400 dark:border-slate-600";
const THIN_BODY_BORDER_CLASS =
  "border !border-solid border-[1px] border-slate-300 dark:border-slate-700";
export const NO_TOP_BORDER_CLASS = "!border-t-0";

/** Dòng chính ô ngày (loại phép / giờ công / gạch): một cỡ chữ, tránh lệch giữa các mã phép. */
const MONTH_DAY_MAIN_CELL_CLASS =
  "pm-ts-day-cell pm-ts-data-cell text-center align-middle leading-none text-slate-900 dark:text-slate-100";

const MONTH_DAY_MAIN_VALUE_CLASS =
  "pm-ts-day-value tabular-nums text-black dark:text-slate-100";

const MONTH_DAY_LEAVE_BADGE_BASE_CLASS = "pm-ts-leave-badge";

/** Ô ngày: class + props a11y khi được phép mở form điểm danh. */
function payrollMonthTimesheetDayCellA11y({
  canOpen,
  dateKey,
  rowId,
  openDayCellEditor,
  tlPage,
}) {
  if (!canOpen) return { className: "", props: {} };
  const activate = () => openDayCellEditor(dateKey, rowId);
  return {
    className: MONTH_DAY_CELL_INTERACTIVE,
    props: {
      role: "button",
      tabIndex: 0,
      title: tlPage(
        "monthlyTimesheetDayCellEditHint",
        "Bấm để sửa điểm danh ngày này.",
      ),
      onClick: (e) => {
        e.preventDefault();
        activate();
      },
      onKeyDown: (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      },
    },
  };
}

export function stickyColStyle(colIndex) {
  let left = 0;
  for (let i = 0; i < colIndex; i++) left += STICKY_COL_WIDTHS[i];
  const isLastStickyCol = colIndex === STICKY_COL_WIDTHS.length - 1;
  return {
    position: "sticky",
    left,
    zIndex: 120 - colIndex,
    width: STICKY_COL_WIDTHS[colIndex],
    minWidth: STICKY_COL_WIDTHS[colIndex],
    maxWidth: STICKY_COL_WIDTHS[colIndex],
    boxSizing: "border-box",
    backgroundClip: "padding-box",
    transform: "translateZ(0)",
    borderRight: isLastStickyCol ? "2px solid #000" : "1px dashed #94a3b8",
  };
}

export function stickyColClass(colIndex) {
  return colIndex === STICKY_COL_WIDTHS.length - 1 ? "pm-ts-sticky-edge" : "";
}

export function monthDayCellStyle() {
  return {
    width: MONTH_DAY_COL_WIDTH,
    minWidth: MONTH_DAY_COL_WIDTH,
    maxWidth: MONTH_DAY_COL_WIDTH,
    boxSizing: "border-box",
  };
}

export function monthDetailCellStyle() {
  return {
    width: PAYROLL_MONTHLY_DETAIL_COL_WIDTH_PX,
    minWidth: PAYROLL_MONTHLY_DETAIL_COL_WIDTH_PX,
    maxWidth: PAYROLL_MONTHLY_DETAIL_COL_WIDTH_PX,
    boxSizing: "border-box",
  };
}

export function monthHeaderStickyStyle(top, zIndex) {
  return {
    position: "sticky",
    top,
    zIndex,
    backgroundClip: "padding-box",
    isolation: "isolate",
  };
}

export function buildPayrollMonthEmployeeDayCells({
  monthDayMeta,
  rep,
  rowId,
}) {
  return monthDayMeta.map(({ dateKey, chunk, bodyBg }) => {
    if (!chunk) {
      return {
        dateKey,
        chunk,
        baseBg: bodyBg,
        beforeJoin: false,
        emp: null,
        main: null,
        coeffMap: null,
      };
    }
    const emp = resolvePayrollMonthDayEmployee(chunk, rowId, rep);
    const joinDate =
      pickPayrollEmployeeJoinDate(rep) || pickPayrollEmployeeJoinDate(emp);
    const beforeJoin = isPayrollMonthDayCellBeforeJoinWithoutAttendance(
      dateKey,
      joinDate,
      emp,
    );
    if (beforeJoin) {
      return {
        dateKey,
        chunk,
        baseBg: bodyBg,
        beforeJoin,
        emp: null,
        main: null,
        coeffMap: null,
      };
    }
    const main = emp ? getPayrollMonthlyMainRowCell(emp, chunk) : null;
    const coeffMap = emp
      ? getPayrollMonthlyCoeffHoursMap(
          payrollOtDayParamsFromMonthChunkEmp(emp, chunk),
        )
      : null;
    return {
      dateKey,
      chunk,
      baseBg: bodyBg,
      beforeJoin,
      emp,
      main,
      coeffMap,
    };
  });
}

function payrollMonthlyEmployeeBlockPropsEqual(prev, next) {
  return (
    prev.rowId === next.rowId &&
    prev.empBlockIdx === next.empBlockIdx &&
    prev.rowDays === next.rowDays &&
    prev.rep === next.rep &&
    prev.summaries === next.summaries &&
    prev.loading === next.loading &&
    prev.user === next.user &&
    prev.userRole === next.userRole &&
    prev.userDepartments === next.userDepartments &&
    prev.openDayCellEditor === next.openDayCellEditor &&
    prev.tlPage === next.tlPage &&
    prev.fmtHours === next.fmtHours &&
    prev.includeAnnualLeaveCols === next.includeAnnualLeaveCols &&
    prev.annualLeaveCols === next.annualLeaveCols
  );
}

const PayrollMonthlyTimesheetDayCell = memo(
  function PayrollMonthlyTimesheetDayCell({
    dayCell,
    rowId,
    rep,
    sr,
    loading,
    user,
    userRole,
    userDepartments,
    isLastSub,
    subrowEdgeClass,
    blockStartClass,
    openDayCellEditor,
    tlPage,
    onRetryDay,
  }) {
    const cellStyle = {
      ...monthDayCellStyle(),
      ...(isLastSub ? { borderBottom: "2px solid #000" } : null),
    };

    if (dayCell.chunk && isPayrollMonthChunkFetchError(dayCell.chunk)) {
      return (
        <td
          style={cellStyle}
          title={dayCell.chunk.errorMessage ?? ""}
          className={`${THIN_BODY_BORDER_CLASS} pm-ts-day-cell pm-ts-data-cell text-center text-rose-600 ${dayCell.baseBg} ${subrowEdgeClass} ${blockStartClass}`}
        >
          {sr.coeff == null ? (
            <button
              type="button"
              className="font-bold hover:underline"
              onClick={() => onRetryDay?.(dayCell.dateKey)}
              aria-label={tlPage("monthlyTimesheetRetryErrors", "Thử lại")}
            >
              <LuTriangleAlert aria-hidden className="mx-auto h-3.5 w-3.5" />
            </button>
          ) : (
            " "
          )}
        </td>
      );
    }

    if (dayCell.beforeJoin) {
      return (
        <td
          style={cellStyle}
          className={`${THIN_BODY_BORDER_CLASS} pm-ts-day-cell pm-ts-data-cell text-center text-slate-300 ${dayCell.baseBg} ${subrowEdgeClass} ${blockStartClass}`}
        >
          {" "}
        </td>
      );
    }

    if (!dayCell.chunk) {
      return (
        <td
          style={cellStyle}
          className={`${THIN_BODY_BORDER_CLASS} pm-ts-day-cell pm-ts-data-cell text-center text-slate-400 ${dayCell.baseBg} ${subrowEdgeClass} ${blockStartClass}`}
        >
          {" "}
        </td>
      );
    }

    const canOpenThisDayCell = canEditPayrollMonthTimesheetGridCell({
      loading,
      user,
      rep,
      rowDayEmp: dayCell.emp,
      userRole,
      userDepartments,
    });
    const { className: dayCellInteractCls, props: dayCellInteract } =
      payrollMonthTimesheetDayCellA11y({
        canOpen: canOpenThisDayCell,
        dateKey: dayCell.dateKey,
        rowId,
        openDayCellEditor,
        tlPage,
      });

    if (!dayCell.emp) {
      const dayCode =
        sr.coeff == null
          ? payrollMonthMainRowDashMark(dayCell.chunk, null)
          : " ";
      return (
        <td
          style={cellStyle}
          className={`${THIN_BODY_BORDER_CLASS} pm-ts-day-cell pm-ts-data-cell text-center align-middle font-bold text-slate-900 dark:text-slate-100 ${dayCell.baseBg} ${subrowEdgeClass} ${blockStartClass} ${dayCellInteractCls}`}
          {...dayCellInteract}
        >
          {dayCode}
        </td>
      );
    }

    if (sr.coeff == null) {
      const main = dayCell.main;
      let inner;
      const isLeaveCell = main.kind === "leave";
      if (isLeaveCell) {
        inner = (
          <div className="pm-ts-leave-wrap">
            <span
              className={`${MONTH_DAY_LEAVE_BADGE_BASE_CLASS} ${getAttendanceLeaveTypeEmphasisBadgeClassName(main.leaveRaw)} ${getAttendanceLeaveTypeCompactBadgeClassName(main.leaveShort)}`}
              title={main.leaveRaw}
            >
              {main.leaveShort}
            </span>
          </div>
        );
      } else if (main.kind === "hours") {
        inner = (
          <div className="pm-ts-day-value-wrap">
            <span className={MONTH_DAY_MAIN_VALUE_CLASS}>
              {formatCoeffHoursForDisplay(main.hours)}
            </span>
          </div>
        );
      } else {
        const dayMark = payrollMonthMainRowDashMark(dayCell.chunk, dayCell.emp);
        inner = (
          <div className="pm-ts-day-value-wrap">
            <span
              className={
                dayMark !== " " ? MONTH_DAY_MAIN_VALUE_CLASS : "pm-ts-day-empty"
              }
            >
              {dayMark}
            </span>
          </div>
        );
      }
      return (
        <td
          style={cellStyle}
          className={`${THIN_BODY_BORDER_CLASS} ${
            isLeaveCell ? "pm-ts-leave-cell" : ""
          } ${MONTH_DAY_MAIN_CELL_CLASS} ${
            isLeaveCell
              ? getAttendanceLeaveTypeEmphasisCellClassName(main.leaveRaw)
              : dayCell.baseBg
          } ${subrowEdgeClass} ${blockStartClass} ${dayCellInteractCls}`}
          {...dayCellInteract}
        >
          {inner}
        </td>
      );
    }

    const coeffTxt = formatPayrollMonthlyCoeffSubrowDayCell({
      emp: dayCell.emp,
      ch: dayCell.chunk,
      sr,
      coeffMap: dayCell.coeffMap,
      main: dayCell.main,
    });
    const show = coeffTxt != null && String(coeffTxt).trim() !== "";
    return (
      <td
        style={cellStyle}
        className={`${THIN_BODY_BORDER_CLASS} pm-ts-day-cell pm-ts-data-cell text-center align-middle ${dayCell.baseBg} ${subrowEdgeClass} ${blockStartClass} ${dayCellInteractCls}`}
        {...dayCellInteract}
      >
        {show ? (
          <div className="pm-ts-day-value-wrap">
            <span className="pm-ts-coeff-value">{coeffTxt}</span>
          </div>
        ) : (
          <div className="pm-ts-day-value-wrap">
            <span className="pm-ts-day-empty"> </span>
          </div>
        )}
      </td>
    );
  },
);

const PayrollMonthlyTimesheetDetailCells = memo(
  function PayrollMonthlyTimesheetDetailCells({
    rowId,
    sr,
    detailValues,
    isLastSub,
    subrowEdgeClass,
    blockStartClass,
    includeAnnualLeaveCols = false,
  }) {
    return detailValues.map((v, idx) => {
      const { groupIndex: group, colInBlock } = resolveMonthlyDetailGroupAndCol(
        idx,
        includeAnnualLeaveCols,
      );
      const groupBg = payrollMonthlyTimesheetDetailGroupBodyClass(group);
      return (
        <td
          key={`detail-${rowId}-${sr.key}-${idx}`}
          style={{
            ...monthDetailCellStyle(),
            ...(isLastSub ? { borderBottom: "2px solid #000" } : null),
          }}
          className={`${THIN_BODY_BORDER_CLASS} ${groupBg} ${subrowEdgeClass} ${
            colInBlock === 0 ? STRONG_BORDER_LEFT_CLASS : ""
          } ${blockStartClass} pm-ts-data-cell pm-ts-detail-cell text-center font-bold text-slate-900 dark:text-slate-100`}
        >
          {v}
        </td>
      );
    });
  },
);

export const PayrollMonthlyTimesheetEmployeeBlock = memo(
  function PayrollMonthlyTimesheetEmployeeBlock({
    rowId,
    empBlockIdx,
    rep,
    rowDays,
    summaries,
    loading,
    user,
    userRole,
    userDepartments,
    openDayCellEditor,
    tlPage,
    fmtHours = null,
    onRetryDay,
    includeAnnualLeaveCols = false,
    annualLeaveCols = EMPTY_PAYROLL_MONTHLY_ANNUAL_LEAVE_COLS,
  }) {
    const sttDisp = empBlockIdx + 1;
    const employeeStripe =
      empBlockIdx % 2 === 0
        ? "bg-white dark:bg-slate-900"
        : "bg-[color:var(--table-row-stripe)]";

    const detailValuesBySubrow = useMemo(
      () =>
        buildMonthlyDetailMatrixForEmployee(summaries, {
          fmtHours,
          includeAnnualLeaveCols,
          annualLeaveCols,
        }),
      [summaries, fmtHours, includeAnnualLeaveCols, annualLeaveCols],
    );

    return (
      <>
        {PAYROLL_MONTHLY_SUBROWS.map((sr, si) => {
          const isLastSub = si === PAYROLL_MONTHLY_SUBROWS.length - 1;
          const isFirstSub = si === 0;
          const subrowEdgeClass = isLastSub ? STRONG_BORDER_BOTTOM_CLASS : "";
          const blockStartClass =
            isFirstSub && empBlockIdx > 0 ? "!border-t-0" : "";
          return (
            <tr
              key={`${rowId}-${sr.key}`}
              className={`pm-ts-row ${si === 0 ? "pm-ts-row--main" : "pm-ts-row--coeff"} ${employeeStripe} hover:bg-slate-50/70 dark:hover:bg-slate-800/35`}
            >
              {si === 0 ? (
                <td
                  rowSpan={PAYROLL_MONTHLY_SUBROWS.length}
                  style={stickyColStyle(0)}
                  className={`${STICKY_TD_BASE_CLASS} ${stickyColClass(0)} text-center font-semibold tabular-nums ${STRONG_BORDER_BOTTOM_CLASS}`}
                >
                  {sttDisp}
                </td>
              ) : null}
              {si === 0 ? (
                <td
                  rowSpan={PAYROLL_MONTHLY_SUBROWS.length}
                  style={stickyColStyle(1)}
                  className={`${STICKY_TD_BASE_CLASS} ${stickyColClass(1)} pm-ts-name-col text-center align-middle leading-tight ${STRONG_BORDER_BOTTOM_CLASS}`}
                  title={rep?.hoVaTen ?? ""}
                >
                  <div className="pm-ts-name-cell">{rep?.hoVaTen ?? "—"}</div>
                </td>
              ) : null}
              <td
                style={{
                  ...stickyColStyle(2),
                  ...(isLastSub ? { borderBottom: "2px solid #000" } : null),
                }}
                className={`${STICKY_TD_BASE_CLASS} ${stickyColClass(2)} pm-ts-sticky-data-cell pm-ts-data-cell pm-ts-mnv-cell text-center ${subrowEdgeClass} ${blockStartClass}`}
                title={rep?.mnv ?? ""}
              >
                {rep?.mnv ? rep.mnv : "—"}
              </td>
              <td
                style={{
                  ...stickyColStyle(3),
                  ...(isLastSub ? { borderBottom: "2px solid #000" } : null),
                }}
                className={`${STICKY_TD_BASE_CLASS} ${stickyColClass(3)} pm-ts-sticky-data-cell pm-ts-data-cell pm-ts-dept-code-cell text-center ${subrowEdgeClass} ${blockStartClass}`}
                title={rep?.maBoPhan ?? ""}
              >
                {rep?.maBoPhan ? String(rep.maBoPhan).trim() : "—"}
              </td>
              <td
                style={{
                  ...stickyColStyle(4),
                  ...(isLastSub ? { borderBottom: "2px solid #000" } : null),
                }}
                className={`${STICKY_TD_BASE_CLASS} ${stickyColClass(4)} pm-ts-sticky-data-cell pm-ts-data-cell pm-ts-bp-cell text-center ${subrowEdgeClass} ${blockStartClass}`}
                title={rep?.boPhan ?? ""}
              >
                {rep?.boPhan ? rep.boPhan : "—"}
              </td>
              <td
                style={{
                  ...stickyColStyle(5),
                  ...(isLastSub ? { borderBottom: "2px solid #000" } : null),
                }}
                className={`${STICKY_TD_BASE_CLASS} ${stickyColClass(5)} pm-ts-sticky-data-cell pm-ts-data-cell pm-ts-coeff-col-cell text-center ${subrowEdgeClass} ${blockStartClass}`}
              >
                {sr.coeff == null ? "\u00a0" : Number(sr.coeff).toFixed(1)}
              </td>
              {rowDays.map((dayCell) => (
                <PayrollMonthlyTimesheetDayCell
                  key={dayCell.dateKey}
                  dayCell={dayCell}
                  rowId={rowId}
                  rep={rep}
                  sr={sr}
                  loading={loading}
                  user={user}
                  userRole={userRole}
                  userDepartments={userDepartments}
                  isLastSub={isLastSub}
                  subrowEdgeClass={subrowEdgeClass}
                  blockStartClass={blockStartClass}
                  openDayCellEditor={openDayCellEditor}
                  tlPage={tlPage}
                  onRetryDay={onRetryDay}
                />
              ))}
              <PayrollMonthlyTimesheetDetailCells
                rowId={rowId}
                sr={sr}
                detailValues={detailValuesBySubrow[si]}
                isLastSub={isLastSub}
                subrowEdgeClass={subrowEdgeClass}
                blockStartClass={blockStartClass}
                includeAnnualLeaveCols={includeAnnualLeaveCols}
              />
            </tr>
          );
        })}
      </>
    );
  },
  payrollMonthlyEmployeeBlockPropsEqual,
);
