import { NIGHT_SHIFT_EARLY_OT_GC_START_MIN } from "@/domain/hr/earlyOvertimeWindows";
import {
  MAX_REGULAR_WORKING_HOURS,
  isNightShiftCaLamViec,
  parseHHMMToMinutes,
  roundHoursToTenths,
} from "./core";
import {
  getNightShiftEarlyPaperworkOvertimeHours,
  isNightOtPaperworkEligible,
} from "./paperworkOvertime";

export const MINUTES_PER_DAY = 24 * 60;

/** Mốc tách giờ công ca đêm / TC ca đêm (05:00). */
const NIGHT_SHIFT_PAYROLL_CUTOFF_MIN = 5 * 60;

/** Khung «Tổng GC ca đêm» lưới tháng: 22:00 → 06:00 (ngày hôm sau), tối đa 8h. */
const NIGHT_SHIFT_MONTHLY_WINDOW_START_MIN = 22 * 60;

const NIGHT_SHIFT_MONTHLY_WINDOW_END_MIN = 6 * 60;

/** Phút trên trục tuyến tính: 05:00 đầu tiên **sau** `timeIn` (phút từ 0:00 ngày của dòng). */
function getNightShiftPayrollCutoffEndMinutes(timeInMinutes) {
  const a = timeInMinutes;
  if (a < NIGHT_SHIFT_PAYROLL_CUTOFF_MIN) return NIGHT_SHIFT_PAYROLL_CUTOFF_MIN;
  return MINUTES_PER_DAY + NIGHT_SHIFT_PAYROLL_CUTOFF_MIN;
}

/** Ca đêm S2: GC từ 19:40 → 05:00 (tối đa 8h); TC sớm có giấy: 17:40–18:40 + 18:40–19:40. */

/**
 * Giờ công ca đêm (tối đa 8) và phút tăng ca sau mốc 05:00 (để × 0.5 / 30p).
 * Vào trước 19:40: GC từ mốc 19:40; từ 19:40 giữ giờ chấm.
 * @returns {{ regularHours: number; otMinutes: number } | null}
 */
export function getNightShiftPayrollRegularHoursAndOtMinutes(
  timeIn,
  timeOut,
  shiftCode,
  payrollEarlyOtPaperwork = undefined,
) {
  if (!isNightShiftCaLamViec(shiftCode)) return null;
  const a = parseHHMMToMinutes(timeIn);
  const b = parseHHMMToMinutes(timeOut);
  if (a == null || b == null) return null;
  let T0 = a;
  if (a < NIGHT_SHIFT_EARLY_OT_GC_START_MIN) {
    T0 = NIGHT_SHIFT_EARLY_OT_GC_START_MIN;
  }
  const T1 = b <= a ? MINUTES_PER_DAY + b : b;
  if (T1 <= T0) return null;

  const C = getNightShiftPayrollCutoffEndMinutes(a);
  const gcEnd = Math.min(T1, C);
  const regularMinutes = Math.max(0, gcEnd - T0);
  const regularHours = Math.min(
    MAX_REGULAR_WORKING_HOURS,
    roundHoursToTenths(regularMinutes / 60),
  );

  let otMinutes = 0;
  if (T1 > C) otMinutes = T1 - C;

  return { regularHours, otMinutes };
}

/**
 * Giờ trong khung 22:00–06:00 (ngày hôm sau), tối đa 8h — dùng xác nhận TC đêm ×2.7.
 * Vào buổi tối (≥22:00): 22:00→24:00 + (nếu qua đêm) 00:00→06:00.
 * Vào sáng sớm (≤06:00): từ giờ vào thực tế → min(giờ ra, 06:00).
 * @returns {number}
 */
export function getPayrollNightOtWindowHours22To06(timeIn, timeOut) {
  const a = parseHHMMToMinutes(timeIn);
  const b = parseHHMMToMinutes(timeOut);
  if (a == null || b == null) return 0;

  const winMorningEnd = NIGHT_SHIFT_MONTHLY_WINDOW_END_MIN;
  const winEveningStart = NIGHT_SHIFT_MONTHLY_WINDOW_START_MIN;
  let minutes = 0;

  if (b <= a) {
    const T0 = a;
    const T1 = MINUTES_PER_DAY + b;
    const winStart = winEveningStart;
    const winEnd = MINUTES_PER_DAY + winMorningEnd;
    const start = Math.max(T0, winStart);
    const end = Math.min(T1, winEnd);
    minutes = Math.max(0, end - start);
  } else if (a <= winMorningEnd) {
    const outMin = Math.min(b, winMorningEnd);
    minutes = Math.max(0, outMin - a);
  } else if (a >= winEveningStart) {
    minutes = Math.max(0, Math.min(b, MINUTES_PER_DAY) - a);
  }

  if (minutes <= 0) return 0;

  const hours = roundHoursToTenths(minutes / 60);
  return Math.min(MAX_REGULAR_WORKING_HOURS, hours);
}

/**
 * Giờ hiển thị cột ×2.7 khi đã xác nhận TC đêm — ngày thường, khung 22:00–06:00 (tối đa 8h).
 * @returns {number | null}
 */
export function resolvePayrollNightOtPaperworkHours(
  timeIn,
  timeOut,
  payrollNightOtPaperwork,
  { payrollOffLike = false, isHolidayDay = false } = {},
) {
  if (payrollNightOtPaperwork !== true) return null;
  if (payrollOffLike || isHolidayDay) return null;
  if (!isNightOtPaperworkEligible(timeIn)) return null;
  const h = getPayrollNightOtWindowHours22To06(timeIn, timeOut);
  return h > 0 ? h : null;
}

/**
 * Tổng GC ca đêm (lưới tháng): ca **S2**, giao [giờ vào, giờ ra] với khung **22:00–06:00**
 * (ngày hôm sau), tối đa **8h** — vd. ra 05:00 = 7h, ra 06:00 = 8h.
 * @returns {number} 0 nếu không phải ca đêm hoặc không có giao với khung.
 */
export function getNightShiftTotalWindowHours22To05(
  timeIn,
  timeOut,
  shiftCode,
) {
  if (!isNightShiftCaLamViec(shiftCode)) return 0;
  return getPayrollNightOtWindowHours22To06(timeIn, timeOut);
}

/** TC ca đêm: sau mốc 05:00, floor(phút / 30) × 0.5 — giống block 30 phút. */
function getNightShiftPayrollOvertimeHoursFromOtMinutes(otMinutes) {
  const m = Number(otMinutes);
  if (!Number.isFinite(m) || m <= 0) return 0;
  return Math.floor(m / 30) * 0.5;
}

/**
 * @returns {number | null} null nếu không phải ca đêm hoặc không tính được.
 */
export function getNightShiftPayrollOvertimeHours(
  timeIn,
  timeOut,
  shiftCode,
  payrollEarlyOtPaperwork = undefined,
) {
  const parts = getNightShiftPayrollRegularHoursAndOtMinutes(
    timeIn,
    timeOut,
    shiftCode,
    payrollEarlyOtPaperwork,
  );
  if (parts == null) return null;
  const postCutoff = getNightShiftPayrollOvertimeHoursFromOtMinutes(
    parts.otMinutes,
  );
  const earlyNight = getNightShiftEarlyPaperworkOvertimeHours(
    timeIn,
    payrollEarlyOtPaperwork,
    shiftCode,
  );
  return postCutoff + earlyNight;
}
