import {
  MAX_REGULAR_WORKING_HOURS,
  appliesTaiXeDayShiftRules,
  appliesTapVuOnlyDayShiftRules,
  appliesTapVuThaiSanDayShiftRules,
  appliesThaiSanOnlyDayShiftRules,
  getEffectiveDayShiftClockInMinutes,
  isNightShiftCaLamViec,
  parseHHMMToMinutes,
  roundHoursToTenths,
} from "./core";
import {
  TAP_THAI_DAY_REGULAR_END_MIN,
  getTaiXeDayShiftRegularHoursNumeric,
  getTaiXeOvertimeHoursFromGioRa,
  getTapVuDayShiftRegularHoursNumeric,
  getTapVuThaiSanOvertimeHoursFromGioRa,
} from "./specialRegimes";
import { getOvertimeHoursFromGioRa } from "./paperworkOvertime";
import {
  MINUTES_PER_DAY,
  getNightShiftPayrollOvertimeHours,
  getNightShiftPayrollRegularHoursAndOtMinutes,
} from "./nightShift";

export function getDayShiftEveningOvertimeHoursFromGioRa(
  timeOut,
  shiftCode,
  includeTapVuInWorkingHours,
  includeThaiSanInWorkingHours,
  includeTaiXeInWorkingHours,
  includeTaiXeTongInWorkingHours,
  otOptions = {},
) {
  if (
    appliesTaiXeDayShiftRules(
      shiftCode,
      includeTaiXeInWorkingHours,
      includeTaiXeTongInWorkingHours,
    )
  ) {
    return getTaiXeOvertimeHoursFromGioRa(timeOut);
  }
  if (
    appliesTapVuThaiSanDayShiftRules(
      shiftCode,
      includeTapVuInWorkingHours,
      includeThaiSanInWorkingHours,
    )
  ) {
    return getTapVuThaiSanOvertimeHoursFromGioRa(timeOut);
  }
  return getOvertimeHoursFromGioRa(timeOut);
}

/**
 * @param {unknown} timeIn
 * @param {unknown} timeOut
 * @param {unknown} [shiftCode] - nếu là ca đêm và ra ≤ vào, tính qua nửa đêm.
 * @param {unknown} [includeTapVuInWorkingHours]
 * @param {unknown} [includeThaiSanInWorkingHours]
 * @returns {number | null}
 */
export function getAttendanceWorkingHoursHours(
  timeIn,
  timeOut,
  shiftCode,
  includeTapVuInWorkingHours = false,
  includeThaiSanInWorkingHours = false,
  includeTaiXeInWorkingHours = false,
  includeTaiXeTongInWorkingHours = false,
) {
  const a = parseHHMMToMinutes(timeIn);
  const b = parseHHMMToMinutes(timeOut);
  if (a == null || b == null) return null;

  const night = isNightShiftCaLamViec(shiftCode);
  if (b <= a) {
    if (!night) return null;
    const spanMinutes = MINUTES_PER_DAY - a + b;
    const raw = roundHoursToTenths(spanMinutes / 60);
    return Math.min(raw, MAX_REGULAR_WORKING_HOURS);
  }

  if (
    !night &&
    appliesTapVuOnlyDayShiftRules(shiftCode, includeTapVuInWorkingHours)
  ) {
    return getTapVuDayShiftRegularHoursNumeric(a, b);
  }

  if (
    !night &&
    appliesTaiXeDayShiftRules(
      shiftCode,
      includeTaiXeInWorkingHours,
      includeTaiXeTongInWorkingHours,
    )
  ) {
    return getTaiXeDayShiftRegularHoursNumeric(a, b);
  }

  if (
    !night &&
    appliesThaiSanOnlyDayShiftRules(
      shiftCode,
      includeTapVuInWorkingHours,
      includeThaiSanInWorkingHours,
    )
  ) {
    const aEff = getEffectiveDayShiftClockInMinutes(a);
    const endCap = Math.min(b, TAP_THAI_DAY_REGULAR_END_MIN);
    if (endCap <= aEff) return null;
    const totalMinutes = endCap - aEff;
    const raw = roundHoursToTenths(totalMinutes / 60);
    return Math.min(raw, MAX_REGULAR_WORKING_HOURS);
  }

  if (!night) {
    const aEff = getEffectiveDayShiftClockInMinutes(a);
    if (b <= aEff) return null;

    // Ca ngày = 2 khung làm việc: 08:00-12:00 và 13:00-17:00 (loại trừ 12:00-13:00).
    const DAY_SHIFT_MORNING_START = 8 * 60;
    const DAY_SHIFT_MORNING_END = 12 * 60;
    const DAY_SHIFT_AFTERNOON_START = 13 * 60;
    const DAY_SHIFT_AFTERNOON_END = 17 * 60;

    const morningMinutes = Math.max(
      0,
      Math.min(b, DAY_SHIFT_MORNING_END) -
        Math.max(aEff, DAY_SHIFT_MORNING_START),
    );
    const afternoonMinutes = Math.max(
      0,
      Math.min(b, DAY_SHIFT_AFTERNOON_END) -
        Math.max(aEff, DAY_SHIFT_AFTERNOON_START),
    );
    const totalMinutes = morningMinutes + afternoonMinutes;
    if (totalMinutes <= 0) return null;

    const raw = roundHoursToTenths(totalMinutes / 60);
    return Math.min(raw, MAX_REGULAR_WORKING_HOURS);
  }

  const raw = roundHoursToTenths((b - a) / 60);
  return Math.min(raw, MAX_REGULAR_WORKING_HOURS);
}

/**
 * @param {unknown} timeIn
 * @param {unknown} timeOut
 * @param {unknown} [shiftCode]
 * @param {unknown} [includeTapVuInWorkingHours]
 * @param {unknown} [includeThaiSanInWorkingHours]
 * @returns {string} Rỗng nếu không tính được.
 */
export function formatAttendanceWorkingHoursLabel(
  timeIn,
  timeOut,
  shiftCode,
  includeTapVuInWorkingHours = false,
  includeThaiSanInWorkingHours = false,
  includeTaiXeInWorkingHours = false,
  includeTaiXeTongInWorkingHours = false,
) {
  const h = getAttendanceWorkingHoursHours(
    timeIn,
    timeOut,
    shiftCode,
    includeTapVuInWorkingHours,
    includeThaiSanInWorkingHours,
    includeTaiXeInWorkingHours,
    includeTaiXeTongInWorkingHours,
  );
  if (h == null) return "";
  return `${h}`;
}

/**
 * Ca đêm ngày off/lễ: GC (đến mốc 05:00, tối đa 8h) + TC ca đêm (sau 05:00) — cùng quy tắc ca đêm ngày thường, một số gộp.
 * @returns {number | null}
 */
export function getNightShiftPayrollOffHolidayMergedHoursNumeric(
  timeIn,
  timeOut,
  shiftCode,
  payrollEarlyOtPaperwork = undefined,
) {
  if (!isNightShiftCaLamViec(shiftCode)) return null;
  const parts = getNightShiftPayrollRegularHoursAndOtMinutes(
    timeIn,
    timeOut,
    shiftCode,
    payrollEarlyOtPaperwork,
  );
  if (parts == null) return null;
  const gc = Number.isFinite(parts.regularHours) ? parts.regularHours : 0;
  const otH = getNightShiftPayrollOvertimeHours(
    timeIn,
    timeOut,
    shiftCode,
    payrollEarlyOtPaperwork,
  );
  const tc = otH != null && Number.isFinite(otH) ? otH : 0;
  return roundHoursToTenths(gc + tc);
}
