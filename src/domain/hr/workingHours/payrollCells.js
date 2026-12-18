import {
  PAYROLL_CELL_DASH,
  getPayrollHalfDayLeaveWorkedHours,
  hasPayrollLeaveType,
  isHalfPnLeaveType,
  payrollHoursCellDisplay,
} from "./cellHelpers";
import { isNightShiftCaLamViec } from "./core";
import {
  formatAttendanceWorkingHoursLabel,
  getNightShiftPayrollOffHolidayMergedHoursNumeric,
} from "./dailyHours";
import { getPayrollDayShiftOffHolidayMergedHoursNumeric } from "./overtime";
import {
  getNightShiftPayrollOvertimeHours,
  getNightShiftPayrollRegularHoursAndOtMinutes,
  resolvePayrollNightOtPaperworkHours,
} from "./nightShift";

/**
 * Cột **Giờ công** (bảng lương).
 * **Ngày off + ca ngày:** «-» — giờ quy đổi nằm ở cột **TC off**.
 * **Ca đêm (không off):** «-» — giờ nằm ở «GC ca đêm» / «TC ca đêm».
 * **Ca đêm + ngày off:** «-» — GC nằm ở «GC ca đêm off».
 */
export function formatPayrollTableWorkingHoursCell(
  timeIn,
  timeOut,
  isOffDay,
  shiftCode,
  leaveType,
  includeTapVuInWorkingHours = false,
  includeThaiSanInWorkingHours = false,
  includeTaiXeInWorkingHours = false,
  includeTaiXeTongInWorkingHours = false,
) {
  if (
    hasPayrollLeaveType(
      leaveType,
      includeTapVuInWorkingHours,
      includeThaiSanInWorkingHours,
    )
  ) {
    if (isHalfPnLeaveType(leaveType) && !isOffDay) {
      const h = getPayrollHalfDayLeaveWorkedHours(
        timeIn,
        timeOut,
        shiftCode,
        includeTapVuInWorkingHours,
        includeThaiSanInWorkingHours,
        includeTaiXeInWorkingHours,
        includeTaiXeTongInWorkingHours,
      );
      if (h != null && h > 0) return payrollHoursCellDisplay(String(h));
    }
    return PAYROLL_CELL_DASH;
  }
  if (isNightShiftCaLamViec(shiftCode)) {
    return PAYROLL_CELL_DASH;
  }
  if (isOffDay) {
    return PAYROLL_CELL_DASH;
  }
  return payrollHoursCellDisplay(
    formatAttendanceWorkingHoursLabel(
      timeIn,
      timeOut,
      shiftCode,
      includeTapVuInWorkingHours,
      includeThaiSanInWorkingHours,
      includeTaiXeInWorkingHours,
      includeTaiXeTongInWorkingHours,
    ) || PAYROLL_CELL_DASH,
  );
}

/**
 * Cột **TC off** (ca ngày): chỉ khi **Ngày off** (OFF), không phải ngày lễ — GC + TC gộp (cùng quy tắc như ngày thường, một ô).
 * Ngày lễ (HOLIDAY): «-» — giờ nằm ở cột **Giờ công ngày lễ**.
 */
export function formatPayrollTableOffDayTcCell(
  timeIn,
  timeOut,
  isStrictOffDay,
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
    ) &&
    !isHalfPnLeaveType(leaveType)
  )
    return PAYROLL_CELL_DASH;
  if (isNightShiftCaLamViec(shiftCode)) {
    return PAYROLL_CELL_DASH;
  }
  if (!isStrictOffDay) {
    return PAYROLL_CELL_DASH;
  }
  const merged = getPayrollDayShiftOffHolidayMergedHoursNumeric(
    timeIn,
    timeOut,
    true,
    false,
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
  return payrollHoursCellDisplay(
    merged == null ? PAYROLL_CELL_DASH : String(merged),
  );
}

/**
 * Cột **Giờ công ngày lễ** — ca ngày, chỉ khi **Ngày lễ** (HOLIDAY). GC + TC gộp một ô.
 */
export function formatPayrollTableHolidayDayWorkingCell(
  timeIn,
  timeOut,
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
    ) &&
    !isHalfPnLeaveType(leaveType)
  )
    return PAYROLL_CELL_DASH;
  if (!isHolidayDay || isNightShiftCaLamViec(shiftCode)) {
    return PAYROLL_CELL_DASH;
  }
  const merged = getPayrollDayShiftOffHolidayMergedHoursNumeric(
    timeIn,
    timeOut,
    false,
    true,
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
  return payrollHoursCellDisplay(
    merged == null ? PAYROLL_CELL_DASH : String(merged),
  );
}

/**
 * Cột **Giờ công ca đêm ngày lễ** — GC ca đêm + TC ca đêm gộp (cùng quy tắc ca đêm BT).
 */
export function formatPayrollTableHolidayNightWorkingCell(
  timeIn,
  timeOut,
  isHolidayDay,
  shiftCode,
  leaveType,
  includeTapVuInWorkingHours = false,
  includeThaiSanInWorkingHours = false,
  includeTaiXeInWorkingHours = false,
  includeTaiXeTongInWorkingHours = false,
  payrollEarlyOtPaperwork = undefined,
) {
  if (
    hasPayrollLeaveType(
      leaveType,
      includeTapVuInWorkingHours,
      includeThaiSanInWorkingHours,
    )
  )
    return PAYROLL_CELL_DASH;
  if (!isHolidayDay || !isNightShiftCaLamViec(shiftCode)) {
    return PAYROLL_CELL_DASH;
  }
  const merged = getNightShiftPayrollOffHolidayMergedHoursNumeric(
    timeIn,
    timeOut,
    shiftCode,
    payrollEarlyOtPaperwork,
  );
  return payrollHoursCellDisplay(
    merged == null ? PAYROLL_CELL_DASH : String(merged),
  );
}

/** Cột «Giờ công ca đêm» — chỉ có số khi `shiftCode` là ca đêm và tính được. */
export function formatPayrollTableNightShiftWorkingCell(
  timeIn,
  timeOut,
  isOffDay,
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
  )
    return PAYROLL_CELL_DASH;
  if (!isNightShiftCaLamViec(shiftCode)) return PAYROLL_CELL_DASH;
  if (isOffDay) return PAYROLL_CELL_DASH;
  const parts = getNightShiftPayrollRegularHoursAndOtMinutes(
    timeIn,
    timeOut,
    shiftCode,
    payrollEarlyOtPaperwork,
  );
  if (parts == null) return PAYROLL_CELL_DASH;
  return payrollHoursCellDisplay(`${parts.regularHours}`);
}

/**
 * Cột «GC ca đêm ngày off (×2.7)» — ngày off + ca đêm S2, hoặc ngày thường đã xác nhận TC đêm (22:00–06:00).
 * Ngày lễ + ca đêm: «-» — GC nằm ở **Giờ công ca đêm ngày lễ**.
 */
export function formatPayrollTableNightShiftOffDayWorkingCell(
  timeIn,
  timeOut,
  isStrictOffDay,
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
  )
    return PAYROLL_CELL_DASH;

  const nightOtHours = resolvePayrollNightOtPaperworkHours(
    timeIn,
    timeOut,
    payrollNightOtPaperwork,
    { payrollOffLike: isStrictOffDay, isHolidayDay },
  );
  if (nightOtHours != null) {
    return payrollHoursCellDisplay(String(nightOtHours));
  }

  if (!isNightShiftCaLamViec(shiftCode)) return PAYROLL_CELL_DASH;
  if (!isStrictOffDay) return PAYROLL_CELL_DASH;
  const merged = getNightShiftPayrollOffHolidayMergedHoursNumeric(
    timeIn,
    timeOut,
    shiftCode,
    payrollEarlyOtPaperwork,
  );
  return payrollHoursCellDisplay(
    merged == null ? PAYROLL_CELL_DASH : String(merged),
  );
}

/** Cột «TC ca đêm» — sau 05:00, 30 phút = 0,5; ngày off/lễ không tách → «-». */
export function formatPayrollTableNightShiftOvertimeCell(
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
  )
    return PAYROLL_CELL_DASH;
  if (!isNightShiftCaLamViec(shiftCode)) return PAYROLL_CELL_DASH;
  if (payrollOffLike) return PAYROLL_CELL_DASH;
  const h = getNightShiftPayrollOvertimeHours(
    timeIn,
    timeOut,
    shiftCode,
    payrollEarlyOtPaperwork,
  );
  if (h == null) return PAYROLL_CELL_DASH;
  if (h === 0) return PAYROLL_CELL_DASH;
  return payrollHoursCellDisplay(String(h));
}
