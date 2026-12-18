import {
  appliesTaiXeDayShiftRules,
  isNightShiftCaLamViec,
  isTaiXeWorkingHoursRegime,
  roundHoursToHundredths,
  roundHoursToTenths,
} from "./core";
import {
  getAttendanceWorkingHoursHours,
  getDayShiftEveningOvertimeHoursFromGioRa,
} from "./dailyHours";
import { getEarlyPaperworkOvertimeHours } from "./paperworkOvertime";
import {
  PAYROLL_CELL_DASH,
  getPayrollHalfDayLeaveWorkedHours,
  hasBothValidAttendanceTimes,
  hasPayrollLeaveType,
  isHalfPnLeaveType,
  payrollHoursCellDisplay,
} from "./cellHelpers";

/** Giờ TC trưa — chọn thủ công trên form điểm danh (`tangCaTrua`). */
export const LUNCH_OT_HOUR_OPTIONS = Object.freeze([0.5, 0.833, 1, 1.5, 2]);

export function parseLunchOtHours(value) {
  if (value === null || value === undefined || value === "") return 0;
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return LUNCH_OT_HOUR_OPTIONS.includes(n) ? n : 0;
}

/** Phút TC tài xế nhập trên form (`tangCaTaiXePhut`) — số nguyên dương, không giới hạn trần. */
function parseDriverOtMinutes(value) {
  if (value === null || value === undefined || value === "") return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n);
}

/** Quy đổi phút TC tài xế → giờ TC (tỷ lệ phút/60, làm tròn 0.01h — VD 20 phút → 0.33). */
function driverOtMinutesToOvertimeHours(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) return 0;
  return roundHoursToHundredths(minutes / 60);
}

function resolveDriverOtHoursForPayroll(
  driverOtMinutes,
  shiftCode,
  includeTaiXeInWorkingHours,
  includeTaiXeTongInWorkingHours,
) {
  if (isNightShiftCaLamViec(shiftCode)) return 0;
  if (
    !appliesTaiXeDayShiftRules(
      shiftCode,
      includeTaiXeInWorkingHours,
      includeTaiXeTongInWorkingHours,
    )
  ) {
    return 0;
  }
  return driverOtMinutesToOvertimeHours(parseDriverOtMinutes(driverOtMinutes));
}

/**
 * Phút TC ca đêm tài xế (`tangCaTaiXeCaDemPhut`) → giờ, hệ số ×2.0 trên lưới tháng.
 * Áp dụng chế độ Tài xế / Tài xế tổng, không phụ thuộc ca S1/S2.
 */
export function resolveDriverNightOtHoursForPayroll(
  driverNightOtMinutes,
  includeTaiXeInWorkingHours,
  includeTaiXeTongInWorkingHours,
) {
  if (
    !isTaiXeWorkingHoursRegime(
      includeTaiXeInWorkingHours,
      includeTaiXeTongInWorkingHours,
    )
  ) {
    return 0;
  }
  return driverOtMinutesToOvertimeHours(
    parseDriverOtMinutes(driverNightOtMinutes),
  );
}

/**
 * Giờ TC khối ngày (cột «Giờ TC»): tăng ca sau 17:30 + (tùy chọn) TC sớm khi có giấy và vào ≤ 06:40.
 * Ca ngày: **bắt buộc có giờ ra hợp lệ** mới tính TC (kể cả phần giấy sớm) — tránh có TC khi chưa chấm giờ ra.
 * @param {boolean | undefined} payrollEarlyOtPaperwork — `true` nếu user xác nhận có giấy.
 * @param {boolean | undefined} payrollLateOtExcluded — `true` nếu user xác nhận KHONG tinh tang ca sau 17:30.
 * @param {unknown} [includeTapVuInWorkingHours]
 * @param {unknown} [includeThaiSanInWorkingHours]
 * @param {unknown} [lunchOtHours] - giờ TC trưa (0.5 / 0.833 / 1 / 1.5 / 2); cộng vào TC off / GC lễ khi gộp.
 * @param {unknown} [driverOtMinutes] - phút TC tài xế nhập thủ công; chỉ áp dụng chế độ Tài xế / Tài xế tổng.
 * @returns {number | null} null nếu không đọc được giờ ra (ca ngày / ca đêm).
 */
export function getPayrollDayOvertimeHoursNumeric(
  timeIn,
  timeOut,
  isOffDay,
  shiftCode,
  payrollEarlyOtPaperwork,
  isHolidayDay = false,
  payrollLateOtExcluded = false,
  includeTapVuInWorkingHours = false,
  includeThaiSanInWorkingHours = false,
  includeTaiXeInWorkingHours = false,
  includeTaiXeTongInWorkingHours = false,
  lunchOtHours = undefined,
  otOptions = {},
  driverOtMinutes = undefined,
) {
  if (isNightShiftCaLamViec(shiftCode)) {
    return 0;
  }

  const eveningOtHoursRaw = getDayShiftEveningOvertimeHoursFromGioRa(
    timeOut,
    shiftCode,
    includeTapVuInWorkingHours,
    includeThaiSanInWorkingHours,
    includeTaiXeInWorkingHours,
    includeTaiXeTongInWorkingHours,
    otOptions,
  );
  const parsedLunchOtHours = parseLunchOtHours(lunchOtHours);
  const driverOtHours = resolveDriverOtHoursForPayroll(
    driverOtMinutes,
    shiftCode,
    includeTaiXeInWorkingHours,
    includeTaiXeTongInWorkingHours,
  );
  const roundFn = roundHoursToTenths;
  if (eveningOtHoursRaw == null) {
    if (driverOtHours <= 0 && parsedLunchOtHours <= 0) return null;
    const earlyOtHours = getEarlyPaperworkOvertimeHours(
      timeIn,
      payrollEarlyOtPaperwork,
      shiftCode,
    );
    return roundFn(earlyOtHours) + parsedLunchOtHours + driverOtHours;
  }
  const eveningOtHours = payrollLateOtExcluded === true ? 0 : eveningOtHoursRaw;
  const earlyOtHours = getEarlyPaperworkOvertimeHours(
    timeIn,
    payrollEarlyOtPaperwork,
    shiftCode,
  );
  const paperOtHours = roundFn(eveningOtHours + earlyOtHours);

  return paperOtHours + parsedLunchOtHours + driverOtHours;
}

/**
 * Ca ngày, ngày off hoặc lễ: Giờ công BT + TC (chiều / giấy sớm) — một số hiển thị gộp (cột TC off / GC lễ).
 * @returns {number | null}
 */
export function getPayrollDayShiftOffHolidayMergedHoursNumeric(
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
  const halfPn = isHalfPnLeaveType(leaveType);
  if (
    hasPayrollLeaveType(
      leaveType,
      includeTapVuInWorkingHours,
      includeThaiSanInWorkingHours,
    ) &&
    !halfPn
  )
    return null;
  if (!isStrictOffDay && !isHolidayDay) return null;
  if (isNightShiftCaLamViec(shiftCode)) return null;
  // OFF/HOLIDAY chỉ tính khi có đủ giờ vào + giờ ra hợp lệ.
  if (!hasBothValidAttendanceTimes(timeIn, timeOut)) return null;
  const h = halfPn
    ? getPayrollHalfDayLeaveWorkedHours(
        timeIn,
        timeOut,
        shiftCode,
        includeTapVuInWorkingHours,
        includeThaiSanInWorkingHours,
        includeTaiXeInWorkingHours,
        includeTaiXeTongInWorkingHours,
      )
    : getAttendanceWorkingHoursHours(
        timeIn,
        timeOut,
        shiftCode,
        includeTapVuInWorkingHours,
        includeThaiSanInWorkingHours,
        includeTaiXeInWorkingHours,
        includeTaiXeTongInWorkingHours,
      );
  const n = getPayrollDayOvertimeHoursNumeric(
    timeIn,
    timeOut,
    isStrictOffDay,
    shiftCode,
    payrollEarlyOtPaperwork,
    isHolidayDay,
    payrollLateOtExcluded,
    includeTapVuInWorkingHours,
    includeThaiSanInWorkingHours,
    includeTaiXeInWorkingHours,
    includeTaiXeTongInWorkingHours,
    lunchOtHours,
    otOptions,
    driverOtMinutes,
  );
  if (h == null && n == null) return null;
  const regularHours = h == null ? 0 : h;
  const overtimeHours = n == null ? 0 : n;
  return regularHours + overtimeHours;
}

/**
 * Cột **TC ca ngày (×1.5)**: sau 17:30 + giấy TC sớm (ca ngày). Ca đêm S2: «-» (dùng cột TC ca đêm).
 * Ngày off/lễ (ca ngày): «-» — TC đã gộp vào TC off / GC ngày lễ.
 */
export function formatPayrollTableDayShiftOvertimeCell(
  timeIn,
  timeOut,
  isOffDay,
  shiftCode,
  payrollEarlyOtPaperwork,
  isHolidayDay = false,
  payrollLateOtExcluded = false,
  includeTapVuInWorkingHours = false,
  includeThaiSanInWorkingHours = false,
  includeTaiXeInWorkingHours = false,
  includeTaiXeTongInWorkingHours = false,
  isCompensatoryDay = false,
  lunchOtHours = undefined,
  otOptions = {},
  driverOtMinutes = undefined,
) {
  const strictOff = isOffDay || isCompensatoryDay;
  if (isNightShiftCaLamViec(shiftCode)) {
    return PAYROLL_CELL_DASH;
  }
  if (strictOff || isHolidayDay) {
    return PAYROLL_CELL_DASH;
  }
  const n = getPayrollDayOvertimeHoursNumeric(
    timeIn,
    timeOut,
    strictOff,
    shiftCode,
    payrollEarlyOtPaperwork,
    isHolidayDay,
    payrollLateOtExcluded,
    includeTapVuInWorkingHours,
    includeThaiSanInWorkingHours,
    includeTaiXeInWorkingHours,
    includeTaiXeTongInWorkingHours,
    lunchOtHours,
    otOptions,
    driverOtMinutes,
  );
  if (n == null) return PAYROLL_CELL_DASH;
  if (n === 0) return PAYROLL_CELL_DASH;
  return payrollHoursCellDisplay(String(n));
}
