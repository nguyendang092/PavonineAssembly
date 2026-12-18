const HHMM = /^(\d{1,2}):(\d{2})(?::\d{2})?$/;

function coerceIncludeWorkingHoursFlag(v) {
  return (
    v === true ||
    String(v ?? "")
      .trim()
      .toUpperCase() === "YES"
  );
}

/** Ca ngày + cờ Tạp vụ hoặc Thai sản: TC chiều từ 16:00 (thay vì 17:00). */
export function appliesTapVuThaiSanDayShiftRules(
  caLamViec,
  includeTapVuInWorkingHours,
  includeThaiSanInWorkingHours,
) {
  if (isNightShiftCaLamViec(caLamViec)) return false;
  return (
    coerceIncludeWorkingHoursFlag(includeTapVuInWorkingHours) ||
    coerceIncludeWorkingHoursFlag(includeThaiSanInWorkingHours)
  );
}

/** Chỉ Tạp vụ (ca ngày): khung sáng/chiều tách nghỉ trưa — không dùng cho Thai sản đơn lẻ. */
export function appliesTapVuOnlyDayShiftRules(
  caLamViec,
  includeTapVuInWorkingHours,
) {
  if (isNightShiftCaLamViec(caLamViec)) return false;
  return coerceIncludeWorkingHoursFlag(includeTapVuInWorkingHours);
}

/** Chỉ Thai sản, không Tạp vụ: GC liên tục đến 16:00 như trước. */
export function appliesThaiSanOnlyDayShiftRules(
  caLamViec,
  includeTapVuInWorkingHours,
  includeThaiSanInWorkingHours,
) {
  if (isNightShiftCaLamViec(caLamViec)) return false;
  if (coerceIncludeWorkingHoursFlag(includeTapVuInWorkingHours)) return false;
  return coerceIncludeWorkingHoursFlag(includeThaiSanInWorkingHours);
}

export function isTaiXeWorkingHoursRegime(
  includeTaiXeInWorkingHours,
  includeTaiXeTongInWorkingHours,
) {
  return (
    coerceIncludeWorkingHoursFlag(includeTaiXeInWorkingHours) ||
    coerceIncludeWorkingHoursFlag(includeTaiXeTongInWorkingHours)
  );
}

/** Tài xế hoặc Tài xế tổng (ca ngày). */
export function appliesTaiXeDayShiftRules(
  caLamViec,
  includeTaiXeInWorkingHours,
  includeTaiXeTongInWorkingHours,
) {
  if (isNightShiftCaLamViec(caLamViec)) return false;
  return isTaiXeWorkingHoursRegime(
    includeTaiXeInWorkingHours,
    includeTaiXeTongInWorkingHours,
  );
}

/**
 * Làm tròn về **0.1 giờ**. Không dùng `Math.round(giờ)` trên số giờ thuần (ví dụ `Math.round(3.5) === 4`).
 * Với số dương: half-up qua `floor(x*10+0.5+ε)/10` — 3.5 giữ là 3.5, không thành 4.
 * @param {number} value
 * @returns {number}
 */
export function roundHoursToTenths(value) {
  if (!Number.isFinite(value)) return value;
  if (value >= 0) return Math.floor(value * 10 + 0.5 + 1e-9) / 10;
  return Math.ceil(value * 10 - 0.5 - 1e-9) / 10;
}

/** Làm tròn về **0.01 giờ** (2 số thập phân). */
export function roundHoursToHundredths(value) {
  if (!Number.isFinite(value)) return value;
  if (value >= 0) return Math.floor(value * 100 + 0.5 + 1e-9) / 100;
  return Math.ceil(value * 100 - 0.5 - 1e-9) / 100;
}

/**
 * Chuỗi hiển thị ô giờ bảng lương — giữ giá trị tính (tối đa 3 số lẻ, vd. 0.833).
 * @param {number} value
 * @returns {string}
 */
export function formatPayrollHoursForDisplay(value) {
  if (!Number.isFinite(value)) return String(value);
  if (value === 0) return "0";
  const n = Math.round(value * 1000 + 1e-9) / 1000;
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(3).replace(/\.?0+$/, "");
}

/** @param {unknown} s */
export function parseHHMMToMinutes(s) {
  if (s == null) return null;
  const t = String(s).trim();
  const m = HHMM.exec(t);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (
    !Number.isFinite(h) ||
    !Number.isFinite(min) ||
    h < 0 ||
    h > 23 ||
    min < 0 ||
    min > 59
  ) {
    return null;
  }
  return h * 60 + min;
}

/** Trước mốc này: giữ phút vào thực (không đẩy lên 08:00). */
const DAY_SHIFT_KEEP_ACTUAL_CLOCK_IN_BEFORE_MIN = 6 * 60;

/** Mốc vào hiệu lực khi chấm sớm (06:00 … trước 08:00). */
const DAY_SHIFT_EFFECTIVE_CLOCK_IN_MIN = 8 * 60;

/** Trần giờ công (cột chính); phần vượt quy vào tăng ca. */
export const MAX_REGULAR_WORKING_HOURS = 8;

/**
 * Phút vào ca ngày dùng để tính thời lượng: sớm trong [06:00, 08:00) → 08:00;
 * trước 06:00 → giữ giờ chấm.
 * @param {number} clockInMin — phút từ 0:00
 */
export function getEffectiveDayShiftClockInMinutes(clockInMin) {
  if (!Number.isFinite(clockInMin)) return clockInMin;
  if (clockInMin < DAY_SHIFT_KEEP_ACTUAL_CLOCK_IN_BEFORE_MIN) return clockInMin;
  if (clockInMin < DAY_SHIFT_EFFECTIVE_CLOCK_IN_MIN)
    return DAY_SHIFT_EFFECTIVE_CLOCK_IN_MIN;
  return clockInMin;
}

/** Đồng bộ cờ `nightShift` trong `attendanceComboStats` + dropdown ca làm việc. */
export function isNightShiftCaLamViec(shiftCode) {
  if (shiftCode == null) return false;
  const s = String(shiftCode).trim().toUpperCase().replace(/\s+/g, "");
  // Quy ước mới: chỉ S2 là ca đêm; S1 đi theo logic ca ngày.
  return s === "S2";
}
