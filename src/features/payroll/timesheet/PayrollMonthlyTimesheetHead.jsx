import { memo } from "react";
import { LuTriangleAlert } from "react-icons/lu";
import { isPayrollMonthChunkFetchError } from "@/features/payroll/timesheet/payrollMonthlyGridData";
import {
  DETAIL_GROUP_KEYS,
  MONTH_DETAIL_ANNUAL_LEAVE_COL_COUNT,
  MONTH_DETAIL_OT_COL_COUNT,
  MONTH_DETAIL_PHASE_COLS_PER_BLOCK,
  MONTH_DETAIL_PHASE_WORKDAY_COL_COUNT,
  MONTH_DETAIL_SATS_COL_COUNT,
  MONTH_DETAIL_WORKDAY_COL_COUNT,
} from "@/features/payroll/timesheet/payrollMonthlyTimesheetLayout";
import { payrollMonthlyTimesheetDetailGroupHeaderClass } from "@/features/payroll/timesheet/payrollMonthlyTimesheetGridStyle";
import {
  NO_TOP_BORDER_CLASS,
  STICKY_TH_BASE_CLASS,
  STRONG_BORDER_LEFT_CLASS,
  THIN_HEAD_BORDER_CLASS,
  monthDayCellStyle,
  monthDetailCellStyle,
  monthHeaderStickyStyle,
  stickyColClass,
  stickyColStyle,
} from "./PayrollMonthlyTimesheetRows";

/**
 * Ba hàng tiêu đề dính của bảng chấm công tháng (cột cố định, ngày trong tháng, khối tổng hợp).
 * `memo`: không vẽ lại khi bảng cuộn (bộ cuộn ảo làm popup render lại liên tục).
 */
export const PayrollMonthlyTimesheetHead = memo(
  function PayrollMonthlyTimesheetHead({
    tlPage,
    headerRowTops,
    monthDayMeta,
    totalDetailColCount,
    includeAnnualLeaveCols,
    detailHeadersByGroup,
  }) {
    return (
      <thead className="pm-ts-thead">
        <tr className="bg-slate-100 dark:bg-slate-800">
          {[0, 1, 2, 3, 4, 5].map((ci) => (
            <th
              key={`h1-${ci}`}
              rowSpan={3}
              style={{
                ...stickyColStyle(ci),
                ...monthHeaderStickyStyle(headerRowTops.row1, 180 - ci),
              }}
              className={`${STICKY_TH_BASE_CLASS} ${stickyColClass(ci)} text-center align-middle`}
            >
              {ci === 0
                ? tlPage("monthlyTimesheetColStt", "STT")
                : ci === 1
                  ? tlPage("monthlyTimesheetColName", "Họ và tên")
                  : ci === 2
                    ? tlPage("monthlyTimesheetColMnv", "MNV")
                    : ci === 3
                      ? tlPage("monthlyTimesheetColDeptCode", "Mã BP")
                      : ci === 4
                        ? tlPage("monthlyTimesheetColDept", "BP")
                        : tlPage("monthlyTimesheetColCoeff", "Hệ số TC")}
            </th>
          ))}
          <th
            colSpan={monthDayMeta.length}
            style={monthHeaderStickyStyle(headerRowTops.row1, 90)}
            className={`${THIN_HEAD_BORDER_CLASS} pm-ts-banner-head bg-slate-200 px-1 py-1.5 text-center font-extrabold text-slate-900 dark:bg-slate-700 dark:text-slate-100`}
          >
            {tlPage("monthlyTimesheetDaysInMonth", "Ngày trong tháng")}
          </th>
          <th
            colSpan={totalDetailColCount}
            style={monthHeaderStickyStyle(headerRowTops.row1, 90)}
            className={`${THIN_HEAD_BORDER_CLASS} ${STRONG_BORDER_LEFT_CLASS} pm-ts-banner-head bg-slate-200 px-1 py-1.5 text-center font-extrabold text-slate-900 dark:bg-slate-700 dark:text-slate-100`}
          >
            {tlPage("monthlyRuleTotalTitle", "THỜI GIAN LÀM VIỆC")}
          </th>
          <th
            colSpan={MONTH_DETAIL_PHASE_COLS_PER_BLOCK}
            style={monthHeaderStickyStyle(headerRowTops.row1, 90)}
            className={`${THIN_HEAD_BORDER_CLASS} ${STRONG_BORDER_LEFT_CLASS} pm-ts-banner-head bg-slate-200 px-1 py-1.5 text-center font-extrabold text-slate-900 dark:bg-slate-700 dark:text-slate-100`}
          >
            {tlPage("monthlyRuleTrialTitle", "THỜI GIAN THỬ VIỆC")}
          </th>
          <th
            colSpan={MONTH_DETAIL_PHASE_COLS_PER_BLOCK}
            style={monthHeaderStickyStyle(headerRowTops.row1, 90)}
            className={`${THIN_HEAD_BORDER_CLASS} ${STRONG_BORDER_LEFT_CLASS} pm-ts-banner-head bg-slate-200 px-1 py-1.5 text-center font-extrabold text-slate-900 dark:bg-slate-700 dark:text-slate-100`}
          >
            {tlPage("monthlyRuleOfficialTitle", "THỜI GIAN HỢP ĐỒNG")}
          </th>
        </tr>
        <tr>
          {monthDayMeta.map((dayMeta) => {
            const isErrorDay = isPayrollMonthChunkFetchError(dayMeta.chunk);
            return (
              <th
                key={dayMeta.dateKey}
                rowSpan={2}
                style={{
                  ...monthDayCellStyle(),
                  ...monthHeaderStickyStyle(headerRowTops.row2, 85),
                }}
                title={
                  isErrorDay ? (dayMeta.chunk?.errorMessage ?? "") : undefined
                }
                className={`${THIN_HEAD_BORDER_CLASS} ${NO_TOP_BORDER_CLASS} pm-ts-day-header px-1 py-1.5 text-center ${dayMeta.headerBg} ${isErrorDay ? "text-rose-700" : ""}`}
              >
                <div className="pm-ts-header-day">
                  {isErrorDay ? (
                    <LuTriangleAlert
                      aria-hidden
                      className="mr-0.5 inline h-3 w-3 align-[-2px]"
                    />
                  ) : null}
                  {String(dayMeta.dayOfMonth).padStart(2, "0")}
                </div>
                <div
                  className={`pm-ts-header-wd ${dayMeta.isSundayLike ? "pm-ts-header-wd--sun" : ""}`}
                >
                  {dayMeta.weekdayLabel}
                </div>
              </th>
            );
          })}
          {DETAIL_GROUP_KEYS.flatMap((groupKey) => {
            const groupBg =
              payrollMonthlyTimesheetDetailGroupHeaderClass(groupKey);
            const isTotal = groupKey === "total";
            const workdayColSpan = isTotal
              ? MONTH_DETAIL_WORKDAY_COL_COUNT
              : MONTH_DETAIL_PHASE_WORKDAY_COL_COUNT;
            return [
              <th
                key={`${groupKey}-workday`}
                colSpan={workdayColSpan}
                style={monthHeaderStickyStyle(headerRowTops.row2, 85)}
                className={`${THIN_HEAD_BORDER_CLASS} ${NO_TOP_BORDER_CLASS} pm-ts-detail-group-head ${groupBg} ${STRONG_BORDER_LEFT_CLASS} px-1 py-1 text-center font-extrabold text-slate-900 dark:text-slate-100`}
              >
                {tlPage("monthlyRuleGroupWorkday", "NGÀY LÀM VIỆC")}
              </th>,
              <th
                key={`${groupKey}-ot`}
                colSpan={MONTH_DETAIL_OT_COL_COUNT}
                style={monthHeaderStickyStyle(headerRowTops.row2, 85)}
                className={`${THIN_HEAD_BORDER_CLASS} ${NO_TOP_BORDER_CLASS} pm-ts-detail-group-head ${groupBg} px-1 py-1 text-center font-extrabold text-slate-900 dark:text-slate-100`}
              >
                {tlPage("monthlyRuleGroupOt", "TĂNG CA (Hrs)")}
              </th>,
              ...(isTotal && includeAnnualLeaveCols
                ? [
                    <th
                      key={`${groupKey}-annual-leave`}
                      colSpan={MONTH_DETAIL_ANNUAL_LEAVE_COL_COUNT}
                      style={monthHeaderStickyStyle(headerRowTops.row2, 85)}
                      className={`${THIN_HEAD_BORDER_CLASS} ${NO_TOP_BORDER_CLASS} pm-ts-detail-group-head ${groupBg} px-1 py-1 text-center font-extrabold text-slate-900 dark:text-slate-100`}
                    >
                      {tlPage("monthlyRuleGroupAnnualLeave", "PHÉP NĂM")}
                    </th>,
                  ]
                : []),
              ...(MONTH_DETAIL_SATS_COL_COUNT > 0
                ? [
                    <th
                      key={`${groupKey}-sats`}
                      colSpan={MONTH_DETAIL_SATS_COL_COUNT}
                      style={monthHeaderStickyStyle(headerRowTops.row2, 85)}
                      className={`${THIN_HEAD_BORDER_CLASS} ${NO_TOP_BORDER_CLASS} pm-ts-detail-group-head ${groupBg} px-1 py-1 text-center font-extrabold text-slate-900 dark:text-slate-100`}
                    >
                      SAT.S
                    </th>,
                  ]
                : []),
            ];
          })}
        </tr>
        <tr>
          {DETAIL_GROUP_KEYS.map((groupKey) => {
            const headers =
              detailHeadersByGroup[groupKey] ?? detailHeadersByGroup.total;
            return headers.map((h, idx) => (
              <th
                key={`${groupKey}-${h}`}
                style={{
                  ...monthDetailCellStyle(),
                  ...monthHeaderStickyStyle(headerRowTops.row3, 80),
                }}
                className={`${THIN_HEAD_BORDER_CLASS} ${NO_TOP_BORDER_CLASS} pm-ts-detail-col-head ${payrollMonthlyTimesheetDetailGroupHeaderClass(groupKey)} ${idx === 0 ? STRONG_BORDER_LEFT_CLASS : ""} px-1 py-1 text-center font-bold text-slate-900 dark:text-slate-100`}
              >
                {h}
              </th>
            ));
          })}
        </tr>
      </thead>
    );
  },
);

/** Dòng đệm trên/dưới khi cuộn ảo theo khối nhân viên. */
export function PayrollMonthlyTimesheetPadBody({ height, colSpan }) {
  if (!(height > 0)) return null;
  return (
    <tbody aria-hidden className="pointer-events-none">
      <tr>
        <td
          colSpan={colSpan}
          style={{ height, padding: 0, border: "none", lineHeight: 0 }}
        />
      </tr>
    </tbody>
  );
}
