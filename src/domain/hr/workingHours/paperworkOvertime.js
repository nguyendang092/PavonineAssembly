import {
  DAY_EARLY_OT_MAX_HOURS,
  DAY_EARLY_PAPERWORK_CUTOFF_MIN,
  NIGHT_EARLY_OT_MAX_HOURS,
  NIGHT_SHIFT_EARLY_PAPERWORK_MIN_IN_MIN,
  NIGHT_SHIFT_OFFICIAL_START_MIN,
  dayEarlyPaperworkOvertimeMinutes,
  nightEarlyPaperworkOvertimeMinutes,
} from "@/domain/hr/earlyOvertimeWindows";
import {
  isNightShiftCaLamViec,
  parseHHMMToMinutes,
  roundHoursToTenths,
} from "./core";

/** Mốc bắt đầu tính tăng ca (17:00). */
const OT_PAY_START_MIN = 17 * 60;

/** Chỉ có tăng ca khi giờ ra sau > 17:30 (phút). */
const OT_ELIGIBLE_AFTER_MIN = 17 * 60 + 30;

/**
 * Giờ tăng ca: từ 17:00 đến giờ ra, cứ 30 phút = 0.5h (làm tròn xuống theo block 30 phút).
 * Chỉ áp dụng khi giờ ra sau 17:30.
 * @param {unknown} timeOut
 * @returns {number | null} null nếu không đọc được giờ ra; 0 nếu không đủ điều kiện TC.
 */
export function getOvertimeHoursFromGioRa(timeOut) {
  const b = parseHHMMToMinutes(timeOut);
  if (b == null) return null;
  if (b <= OT_ELIGIBLE_AFTER_MIN) return 0;
  const minutesFrom17 = b - OT_PAY_START_MIN;
  if (minutesFrom17 <= 0) return 0;
  const blocks = Math.floor(minutesFrom17 / 30);
  return blocks * 0.5;
}

/**
 * Ca ngày, giờ vào ≤ 06:40 — đủ điều kiện hỏi «có giấy tăng ca sớm» (bảng lương).
 * Không áp dụng ca đêm (cột TC riêng).
 */
export function isEarlyArrivalFor0600PaperworkOvertime(timeIn, shiftCode) {
  if (isNightShiftCaLamViec(shiftCode)) return false;
  const a = parseHHMMToMinutes(timeIn);
  if (a == null) return false;
  return a <= DAY_EARLY_PAPERWORK_CUTOFF_MIN;
}

/**
 * Ca đêm S2: vào từ 15:00 đến ≤ 18:40 — đủ điều kiện xác nhận giấy TC trước giờ vào chính thức.
 */
export function isEarlyArrivalForNightShiftPaperworkOvertime(
  timeIn,
  shiftCode,
) {
  if (!isNightShiftCaLamViec(shiftCode)) return false;
  const a = parseHHMMToMinutes(timeIn);
  if (a == null) return false;
  return (
    a >= NIGHT_SHIFT_EARLY_PAPERWORK_MIN_IN_MIN &&
    a <= NIGHT_SHIFT_OFFICIAL_START_MIN
  );
}

/** Popup xác nhận TC đêm — giờ vào từ 22:00 đến 05:00 (mọi ca). */
const NIGHT_OT_PAPERWORK_ENTRY_START_MIN = 22 * 60;

const NIGHT_OT_PAPERWORK_ENTRY_END_MIN = 5 * 60;

export function isNightOtPaperworkEligible(timeIn) {
  const a = parseHHMMToMinutes(timeIn);
  if (a == null) return false;
  return (
    a >= NIGHT_OT_PAPERWORK_ENTRY_START_MIN ||
    a <= NIGHT_OT_PAPERWORK_ENTRY_END_MIN
  );
}

/** Ca ngày (≤ 06:40) hoặc ca đêm (15:00–18:40) — hiện popup xác nhận giấy TC sớm. */
export function isEarlyArrivalForPaperworkOvertime(timeIn, shiftCode) {
  return (
    isEarlyArrivalFor0600PaperworkOvertime(timeIn, shiftCode) ||
    isEarlyArrivalForNightShiftPaperworkOvertime(timeIn, shiftCode)
  );
}

/**
 * Cờ giấy TC sớm chỉ có hiệu lực khi đủ điều kiện (ca ngày ≤ 06:40 hoặc ca đêm ≤ 18:40).
 * @param {unknown} timeIn
 * @param {unknown} shiftCode
 * @param {boolean | undefined} payrollEarlyOtPaperwork
 * @returns {true | undefined}
 */
export function effectivePayrollEarlyOtPaperwork(
  timeIn,
  shiftCode,
  payrollEarlyOtPaperwork,
) {
  if (payrollEarlyOtPaperwork !== true) return undefined;
  if (!isEarlyArrivalForPaperworkOvertime(timeIn, shiftCode)) return undefined;
  return true;
}

/**
 * TC ca đêm trước giờ vào chính thức: khung mốc 17:40–18:40 / 18:40–19:40 (tối đa 2h), làm tròn 0,1h.
 * @param {unknown} timeIn
 * @param {boolean | undefined} payrollEarlyOtPaperwork
 * @param {unknown} shiftCode
 * @returns {number}
 */
export function getNightShiftEarlyPaperworkOvertimeHours(
  timeIn,
  payrollEarlyOtPaperwork,
  shiftCode,
) {
  if (payrollEarlyOtPaperwork !== true) return 0;
  if (!isEarlyArrivalForNightShiftPaperworkOvertime(timeIn, shiftCode))
    return 0;
  const a = parseHHMMToMinutes(timeIn);
  if (a == null) return 0;
  const minutes = nightEarlyPaperworkOvertimeMinutes(a);
  if (minutes <= 0) return 0;
  return roundHoursToTenths(Math.min(minutes / 60, NIGHT_EARLY_OT_MAX_HOURS));
}

/**
 * TC sớm (có giấy, vào ≤ 06:40): trước 06:00 → 2 khung (2h); từ 06:00 → 06:40–07:40 (1h).
 * @param {unknown} timeIn
 * @param {boolean | undefined} payrollEarlyOtPaperwork
 * @param {unknown} shiftCode
 * @returns {number}
 */
export function getEarlyPaperworkOvertimeHours(
  timeIn,
  payrollEarlyOtPaperwork,
  shiftCode,
) {
  if (payrollEarlyOtPaperwork !== true) return 0;
  if (!isEarlyArrivalFor0600PaperworkOvertime(timeIn, shiftCode)) return 0;
  const a = parseHHMMToMinutes(timeIn);
  if (a == null) return 0;
  const minutes = dayEarlyPaperworkOvertimeMinutes(a);
  if (minutes <= 0) return 0;
  return roundHoursToTenths(Math.min(minutes / 60, DAY_EARLY_OT_MAX_HOURS));
}
