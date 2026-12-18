import {
  MAX_REGULAR_WORKING_HOURS,
  parseHHMMToMinutes,
  roundHoursToTenths,
} from "./core";

/** Mốc 16:00 — GC chế độ Thai sản (ca ngày, không Tạp vụ). */
export const TAP_THAI_DAY_REGULAR_END_MIN = 16 * 60;

/** Tạp vụ — ca sáng 07:00–11:30 (tối đa 4,5h); ca chiều 12:30–16:00 (tối đa 3,5h). */
const TAPVU_MORNING_START_MIN = 7 * 60;

const TAPVU_MORNING_END_MIN = 11 * 60 + 30;

const TAPVU_MORNING_MAX_MIN = Math.floor(4.5 * 60); // 270 phút

const TAPVU_AFTERNOON_START_MIN = 12 * 60 + 30;

const TAPVU_AFTERNOON_END_MIN = 16 * 60;

const TAPVU_AFTERNOON_MAX_MIN = Math.floor(3.5 * 60); // 210 phút

/**
 * Chấm trước 07:00 → mốc vào hiệu lực 07:00 (ca Tạp vụ — ca sáng).
 * @param {number} clockInMin
 */
function getEffectiveTapVuMorningClockInMinutes(clockInMin) {
  if (!Number.isFinite(clockInMin)) return clockInMin;
  if (clockInMin < TAPVU_MORNING_START_MIN) return TAPVU_MORNING_START_MIN;
  return clockInMin;
}

/**
 * Giờ công GC ca ngày — chế độ Tạp vụ (hai khung, loại trừ trưa).
 * @param {number} a — parseHHMMToMinutes(timeIn)
 * @param {number} b — parseHHMMToMinutes(timeOut)
 * @returns {number | null}
 */
export function getTapVuDayShiftRegularHoursNumeric(a, b) {
  const aEffMorning = getEffectiveTapVuMorningClockInMinutes(a);
  const mStart = Math.max(aEffMorning, TAPVU_MORNING_START_MIN);
  const mEnd = Math.min(b, TAPVU_MORNING_END_MIN);
  let morningMin = Math.max(0, mEnd - mStart);
  morningMin = Math.min(morningMin, TAPVU_MORNING_MAX_MIN);

  const aftStart = Math.max(a, TAPVU_AFTERNOON_START_MIN);
  const aftEnd = Math.min(b, TAPVU_AFTERNOON_END_MIN);
  let afternoonMin = Math.max(0, aftEnd - aftStart);
  afternoonMin = Math.min(afternoonMin, TAPVU_AFTERNOON_MAX_MIN);

  const totalMinutes = morningMin + afternoonMin;
  if (totalMinutes <= 0) return null;
  const raw = roundHoursToTenths(totalMinutes / 60);
  return Math.min(raw, MAX_REGULAR_WORKING_HOURS);
}

/**
 * TC chiều (Tạp vụ / Thai sản): từ 16:00, block 30 phút; chỉ khi giờ ra sau 16:30.
 * @param {unknown} timeOut
 * @returns {number | null}
 */
export function getTapVuThaiSanOvertimeHoursFromGioRa(timeOut) {
  const TAP_THAI_OT_PAY_START_MIN = 16 * 60;
  const TAP_THAI_OT_ELIGIBLE_AFTER_MIN = 16 * 60 + 30;
  const b = parseHHMMToMinutes(timeOut);
  if (b == null) return null;
  if (b <= TAP_THAI_OT_ELIGIBLE_AFTER_MIN) return 0;
  const minutesFrom16 = b - TAP_THAI_OT_PAY_START_MIN;
  if (minutesFrom16 <= 0) return 0;
  const blocks = Math.floor(minutesFrom16 / 30);
  return blocks * 0.5;
}

/** Tài xế / Tài xế tổng — GC khung 07:00–19:00. */
const TAIXE_REGULAR_START_MIN = 7 * 60;

const TAIXE_REGULAR_END_MIN = 19 * 60;

/** TC sau 19:00 (block 30 phút; chỉ khi giờ ra sau 19:30). */
const TAIXE_OT_PAY_START_MIN = 19 * 60;

const TAIXE_OT_ELIGIBLE_AFTER_MIN = 19 * 60 + 30;

function getEffectiveTaiXeClockInMinutes(clockInMin) {
  if (!Number.isFinite(clockInMin)) return clockInMin;
  if (clockInMin < TAIXE_REGULAR_START_MIN) return TAIXE_REGULAR_START_MIN;
  return clockInMin;
}

export function getTaiXeDayShiftRegularHoursNumeric(a, b) {
  const aEff = getEffectiveTaiXeClockInMinutes(a);
  const endCap = Math.min(b, TAIXE_REGULAR_END_MIN);
  if (endCap <= aEff) return null;
  const totalMinutes = endCap - aEff;
  const raw = roundHoursToTenths(totalMinutes / 60);
  return Math.min(raw, MAX_REGULAR_WORKING_HOURS);
}

/**
 * TC ca ngày — Tài xế / Tài xế tổng: từ 19:00, block 30 phút; chỉ khi giờ ra sau 19:30.
 * @param {unknown} timeOut
 * @returns {number | null}
 */
export function getTaiXeOvertimeHoursFromGioRa(timeOut) {
  const b = parseHHMMToMinutes(timeOut);
  if (b == null) return null;
  if (b <= TAIXE_OT_ELIGIBLE_AFTER_MIN) return 0;
  const minutesFrom19 = b - TAIXE_OT_PAY_START_MIN;
  if (minutesFrom19 <= 0) return 0;
  const blocks = Math.floor(minutesFrom19 / 30);
  return blocks * 0.5;
}
