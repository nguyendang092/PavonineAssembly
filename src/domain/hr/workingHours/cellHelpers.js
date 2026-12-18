import {
  formatAttendanceLeaveTypeColumnDisplay,
  isAttendanceActualLeaveType,
} from "@/domain/hr/gioVaoTypeOptions";
import {
  formatPayrollHoursForDisplay,
  isNightShiftCaLamViec,
  parseHHMMToMinutes,
} from "./core";
import { getAttendanceWorkingHoursHours } from "./dailyHours";

/** Ký tự thống nhất cho ô không có số / 0 giờ (tránh lẫn em-dash «—»). */
export const PAYROLL_CELL_DASH = "-";

export function hasPayrollLeaveType(
  leaveType,
  includeTapVuInWorkingHours = false,
  includeThaiSanInWorkingHours = false,
  includeTaiXeInWorkingHours = false,
  includeTaiXeTongInWorkingHours = false,
) {
  return isAttendanceActualLeaveType(leaveType, {
    includeTapVuInWorkingHours,
    includeThaiSanInWorkingHours,
  });
}

export function isHalfPnLeaveType(leaveType) {
  return formatAttendanceLeaveTypeColumnDisplay(leaveType) === "1/2PN";
}

export function hasBothValidAttendanceTimes(timeIn, timeOut) {
  return (
    parseHHMMToMinutes(timeIn) != null && parseHHMMToMinutes(timeOut) != null
  );
}

const HALF_DAY_MORNING_START_MIN = 8 * 60;

const HALF_DAY_NOON_MIN = 12 * 60;

export function getPayrollHalfDayLeaveWorkedHours(
  timeIn,
  timeOut,
  shiftCode,
  includeTapVuInWorkingHours = false,
  includeThaiSanInWorkingHours = false,
  includeTaiXeInWorkingHours = false,
  includeTaiXeTongInWorkingHours = false,
) {
  if (isNightShiftCaLamViec(shiftCode)) return null;
  const a = parseHHMMToMinutes(timeIn);
  const b = parseHHMMToMinutes(timeOut);
  if (a == null || b == null) return null;

  // 1/2PN nghỉ buổi chiều: làm buổi sáng (vào trước 08:00) => 4h cố định.
  if (a < HALF_DAY_MORNING_START_MIN && b > a) return 4;
  // 1/2PN nghỉ buổi sáng: làm buổi chiều (từ 12:00) => 4h cố định.
  if (a >= HALF_DAY_NOON_MIN && b > a) return 4;

  const h = getAttendanceWorkingHoursHours(
    timeIn,
    timeOut,
    shiftCode,
    includeTapVuInWorkingHours,
    includeThaiSanInWorkingHours,
    includeTaiXeInWorkingHours,
    includeTaiXeTongInWorkingHours,
  );
  if (h == null || h <= 0) return null;
  // Luôn chặn trần 4h cho 1/2PN để không xuất hiện 4.5.
  return Math.min(4, h);
}

/**
 * Khối bảng lương (GC/TC): tham số nội bộ tiếng Anh — `timeIn`, `timeOut`, `shiftCode`,
 * `leaveType`, `payrollEarlyOtPaperwork`, `payrollLateOtExcluded`, `lunchOtHours`;
 * giờ công thường / tăng ca trong tính toán: `regularHours`, `overtimeHours`.
 * Đọc từ bản ghi RTDB qua `PAYROLL_EMP`; gộp ngày qua `payrollOtDayParamsFromEmp`.
 */

/** Chuỗi hiển thị ô giờ lương: số thực (không làm tròn 0,5h); 0, rỗng, em-dash → «-». */
export function payrollHoursCellDisplay(value) {
  if (value == null) return PAYROLL_CELL_DASH;
  const s = String(value).trim();
  if (s === "" || s === "—") return PAYROLL_CELL_DASH;
  const n = Number(s.replace(",", "."));
  if (!Number.isFinite(n)) return s;
  if (n === 0) return PAYROLL_CELL_DASH;
  return formatPayrollHoursForDisplay(n);
}
