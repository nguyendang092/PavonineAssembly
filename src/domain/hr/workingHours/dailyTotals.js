import {
  PAYROLL_CELL_DASH,
  getPayrollHalfDayLeaveWorkedHours,
  hasPayrollLeaveType,
  isHalfPnLeaveType,
  payrollHoursCellDisplay,
} from "./cellHelpers";
import { isNightShiftCaLamViec, roundHoursToTenths } from "./core";
import {
  getPayrollDayOvertimeHoursNumeric,
  getPayrollDayShiftOffHolidayMergedHoursNumeric,
} from "./overtime";
import {
  getAttendanceWorkingHoursHours,
  getNightShiftPayrollOffHolidayMergedHoursNumeric,
} from "./dailyHours";
import {
  getNightShiftPayrollOvertimeHours,
  getNightShiftPayrollRegularHoursAndOtMinutes,
} from "./nightShift";

/**
 * Tổng GC (khối ngày): Giờ công + Giờ TC.
 * Ngày off / lễ (ca ngày): một tổng — đã gộp GC + TC trong TC off / GC lễ (cột Giờ TC ngày off/lễ là «-»).
 * Ca đêm: không cộng khối ngày — dùng «Tổng GC ca đêm».
 */
function payrollTotalDayGcNumeric(
  timeIn,
  timeOut,
  isStrictOffDay,
  isHolidayDay,
  shiftCode,
  payrollEarlyOtPaperwork,
  leaveType,
  payrollLateOtExcluded = false,
  includeTapVuInWorkingHours = false,
  includeThaiSanInWorkingHours = false,
  includeTaiXeInWorkingHours = false,
  includeTaiXeTongInWorkingHours = false,
  lunchOtHours = undefined,
  otOptions = {},
  driverOtMinutes = undefined,
) {
  if (
    hasPayrollLeaveType(
      leaveType,
      includeTapVuInWorkingHours,
      includeThaiSanInWorkingHours,
    )
  ) {
    if (isHalfPnLeaveType(leaveType) && !isNightShiftCaLamViec(shiftCode)) {
      if (!isStrictOffDay && !isHolidayDay) {
        const h = getPayrollHalfDayLeaveWorkedHours(
          timeIn,
          timeOut,
          shiftCode,
          includeTapVuInWorkingHours,
          includeThaiSanInWorkingHours,
          includeTaiXeInWorkingHours,
          includeTaiXeTongInWorkingHours,
        );
        const regularHours = h == null ? 0 : h;
        const n = getPayrollDayOvertimeHoursNumeric(
          timeIn,
          timeOut,
          false,
          shiftCode,
          payrollEarlyOtPaperwork,
          false,
          payrollLateOtExcluded,
          includeTapVuInWorkingHours,
          includeThaiSanInWorkingHours,
          includeTaiXeInWorkingHours,
          includeTaiXeTongInWorkingHours,
          lunchOtHours,
          otOptions,
          driverOtMinutes,
        );
        const overtimeHours = n == null ? 0 : n;
        return regularHours + overtimeHours;
      }
      const merged = getPayrollDayShiftOffHolidayMergedHoursNumeric(
        timeIn,
        timeOut,
        isStrictOffDay,
        isHolidayDay,
        shiftCode,
        payrollEarlyOtPaperwork,
        leaveType,
        payrollLateOtExcluded,
        includeTapVuInWorkingHours,
        includeThaiSanInWorkingHours,
        includeTaiXeInWorkingHours,
        includeTaiXeTongInWorkingHours,
        lunchOtHours,
        otOptions,
        driverOtMinutes,
      );
      return merged == null ? 0 : merged;
    }
    return 0;
  }
  let regularHours = 0;
  if (!isNightShiftCaLamViec(shiftCode)) {
    const h = getAttendanceWorkingHoursHours(
      timeIn,
      timeOut,
      shiftCode,
      includeTapVuInWorkingHours,
      includeThaiSanInWorkingHours,
      includeTaiXeInWorkingHours,
      includeTaiXeTongInWorkingHours,
    );
    if (isStrictOffDay || isHolidayDay) {
      regularHours = 0;
    } else {
      regularHours = h == null ? 0 : h;
    }
  }
  let overtimeHours = 0;
  if (!isStrictOffDay && !isHolidayDay) {
    if (!isNightShiftCaLamViec(shiftCode)) {
      const n = getPayrollDayOvertimeHoursNumeric(
        timeIn,
        timeOut,
        false,
        shiftCode,
        payrollEarlyOtPaperwork,
        false,
        payrollLateOtExcluded,
        includeTapVuInWorkingHours,
        includeThaiSanInWorkingHours,
        includeTaiXeInWorkingHours,
        includeTaiXeTongInWorkingHours,
        lunchOtHours,
        otOptions,
        driverOtMinutes,
      );
      overtimeHours = n == null ? 0 : n;
    }
  } else if (
    (isStrictOffDay || isHolidayDay) &&
    !isNightShiftCaLamViec(shiftCode)
  ) {
    const merged = getPayrollDayShiftOffHolidayMergedHoursNumeric(
      timeIn,
      timeOut,
      isStrictOffDay,
      isHolidayDay,
      shiftCode,
      payrollEarlyOtPaperwork,
      leaveType,
      payrollLateOtExcluded,
      includeTapVuInWorkingHours,
      includeThaiSanInWorkingHours,
      includeTaiXeInWorkingHours,
      includeTaiXeTongInWorkingHours,
      lunchOtHours,
      otOptions,
      driverOtMinutes,
    );
    return merged == null ? 0 : merged;
  }
  return regularHours + overtimeHours;
}

export function formatPayrollTableTotalDayGcCell(
  timeIn,
  timeOut,
  isStrictOffDay,
  isHolidayDay,
  shiftCode,
  payrollEarlyOtPaperwork,
  leaveType,
  payrollLateOtExcluded = false,
  includeTapVuInWorkingHours = false,
  includeThaiSanInWorkingHours = false,
  includeTaiXeInWorkingHours = false,
  includeTaiXeTongInWorkingHours = false,
  lunchOtHours = undefined,
  otOptions = {},
  driverOtMinutes = undefined,
) {
  const sum = payrollTotalDayGcNumeric(
    timeIn,
    timeOut,
    isStrictOffDay,
    isHolidayDay,
    shiftCode,
    payrollEarlyOtPaperwork,
    leaveType,
    payrollLateOtExcluded,
    includeTapVuInWorkingHours,
    includeThaiSanInWorkingHours,
    includeTaiXeInWorkingHours,
    includeTaiXeTongInWorkingHours,
    lunchOtHours,
    otOptions,
    driverOtMinutes,
  );
  if (sum === 0) return PAYROLL_CELL_DASH;
  return payrollHoursCellDisplay(String(sum));
}

/**
 * Tổng khối ca đêm (số) — GC + TC; ngày off/lễ gộp một cột.
 * Đồng bộ `formatPayrollTableTotalNightGcCell` và cột «Tổng GC ca đêm» lưới tháng.
 * @returns {number}
 */
export function getPayrollTableTotalNightGcHoursNumeric(
  timeIn,
  timeOut,
  payrollOffLike,
  shiftCode,
  leaveType,
  includeTapVuInWorkingHours = false,
  includeThaiSanInWorkingHours = false,
  includeTaiXeInWorkingHours = false,
  includeTaiXeTongInWorkingHours = false,
  payrollEarlyOtPaperwork = undefined,
  payrollNightOtPaperwork = undefined,
  isHolidayDay = false,
) {
  if (
    hasPayrollLeaveType(
      leaveType,
      includeTapVuInWorkingHours,
      includeThaiSanInWorkingHours,
    )
  ) {
    return 0;
  }

  if (!isNightShiftCaLamViec(shiftCode)) return 0;

  if (payrollOffLike || isHolidayDay) {
    const merged = getNightShiftPayrollOffHolidayMergedHoursNumeric(
      timeIn,
      timeOut,
      shiftCode,
      payrollEarlyOtPaperwork,
    );
    return merged == null || !Number.isFinite(merged) || merged <= 0
      ? 0
      : merged;
  }

  const parts = getNightShiftPayrollRegularHoursAndOtMinutes(
    timeIn,
    timeOut,
    shiftCode,
    payrollEarlyOtPaperwork,
  );
  const regularHours =
    parts != null && Number.isFinite(parts.regularHours)
      ? parts.regularHours
      : 0;
  const otH = getNightShiftPayrollOvertimeHours(
    timeIn,
    timeOut,
    shiftCode,
    payrollEarlyOtPaperwork,
  );
  const overtimeHours = otH != null && Number.isFinite(otH) ? otH : 0;
  const sum = regularHours + overtimeHours;
  return sum > 0 ? roundHoursToTenths(sum) : 0;
}

/** Tổng khối ca đêm: GC + TC (ngày off/lễ = đã gộp trong một cột GC ca đêm off/lễ). */
export function formatPayrollTableTotalNightGcCell(
  timeIn,
  timeOut,
  payrollOffLike,
  shiftCode,
  leaveType,
  includeTapVuInWorkingHours = false,
  includeThaiSanInWorkingHours = false,
  includeTaiXeInWorkingHours = false,
  includeTaiXeTongInWorkingHours = false,
  payrollEarlyOtPaperwork = undefined,
  payrollNightOtPaperwork = undefined,
  isHolidayDay = false,
) {
  const sum = getPayrollTableTotalNightGcHoursNumeric(
    timeIn,
    timeOut,
    payrollOffLike,
    shiftCode,
    leaveType,
    includeTapVuInWorkingHours,
    includeThaiSanInWorkingHours,
    includeTaiXeInWorkingHours,
    includeTaiXeTongInWorkingHours,
    payrollEarlyOtPaperwork,
    payrollNightOtPaperwork,
    isHolidayDay,
  );
  if (sum === 0) return PAYROLL_CELL_DASH;
  return payrollHoursCellDisplay(String(sum));
}
