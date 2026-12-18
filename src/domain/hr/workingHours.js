/**
 * Giờ công hiển thị trên bảng điểm danh / lương.
 * Ca ngày: chia khung làm việc thành 2 khoảng loại trừ nghỉ trưa `12:00–13:00`:
 * - Sáng: `08:00–12:00`
 * - Chiều: `13:00–17:00`
 *
 * Khi chấm sớm: dùng **mốc vào hiệu lực** để tính thời lượng — **08:00** nếu chấm từ
 * **06:00** đến **trước 08:00**; **trước 06:00** vẫn dùng **giờ chấm thực** (nhưng phần
 * trước 08:00 vẫn bị loại trừ vì không nằm trong khung làm việc).
 *
 * Giờ công = tổng thời lượng (giao thời gian [giờ vào, giờ ra) với các khung làm việc),
 * làm tròn 0.1h, **tối đa 8 giờ** (phần trên 8h không cộng ở đây vì đã tách sang cột giờ tăng ca).
 *
 * **Ca đêm:** `caLamViec` là **S2** (cùng quy tắc `isNightShiftCaLamViec` / thống kê combo). Khi
 * `giờ ra` ≤ `giờ vào` (ví dụ 22:00 → 06:00) hệ thống coi là **qua nửa đêm**:
 * thời lượng = (24h − vào) + ra, trần 8h. Cột **Giờ TC** (tăng ca sau 17:30) vẫn
 * theo quy tắc ngày — ca đêm ra sáng thường không tính TC kiểu đó; cần quy định
 * riêng nếu công ty có phụ cấp ca đêm.
 *
 * **Giờ công ca đêm / TC ca đêm (cột lương riêng):** chỉ khi `caLamViec` là ca đêm.
 * Mốc **05:00** lấy là **05:00 cùng ngày** với giờ vào nếu vào trước 05:00, không thì
 * **05:00 ngày hôm sau**. Giờ công ca đêm = thời lượng từ giờ vào đến **trước** mốc
 * (đến `min(giờ ra, mốc)` trên trục thời gian, có qua đêm), **tối đa 8 giờ** (làm tròn 0.1).
 * Phần làm việc **sau** mốc 05:00: cứ **30 phút = 0,5 giờ** TC ca đêm (làm tròn xuống theo block 30 phút).
 *
 * **Ca đêm ngày off / ngày lễ:** **GC ca đêm** + **TC ca đêm** gộp **một** số (cùng quy tắc mốc 05:00 như ngày thường) — hiển thị ở **GC ca đêm off** / **GC ca đêm ngày lễ**; cột **TC ca đêm** là «-».
 * **Ngày off / ngày lễ + ca ngày:** **Giờ công BT** + **TC chiều/giấy** gộp **một** số ở **TC off** / **GC ngày lễ** (hệ số quy đổi giống nhau — không tách cột Giờ TC).
 * **Ngày không off/lễ:** giờ công / TC như quy tắc khung ca thường.
 *
 * **Chế độ Tạp vụ** (`includeTapVuInWorkingHours`, chỉ **ca ngày**): **ca sáng** **07:00–11:30**
 * (chấm trước 07:00 → mốc vào **07:00**), **tối đa 4,5 giờ**; nghỉ trưa; **ca chiều** **12:30–16:00**,
 * **tối đa 3,5 giờ**. Tổng GC **tối đa 8 giờ**. Sau **16:00** → **Giờ TC** như hiện tại (block 30 phút, có điều kiện sau 16:30).
 *
 * **Chế độ Thai sản** (`includeThaiSanInWorkingHours`, chỉ **ca ngày**, không bật Tạp vụ): GC = thời lượng
 * liên tục từ mốc vào hiệu lực (ca ngày thường) đến **16:00** hoặc giờ ra, **tối đa 8 giờ**; sau **16:00** → TC như trên.
 *
 * **Chế độ Tài xế / Tài xế tổng** (`includeTaiXeInWorkingHours` / `includeTaiXeTongInWorkingHours`, chỉ **ca ngày**):
 * GC liên tục **07:00–19:00** (chấm trước 07:00 → mốc vào **07:00**), **tối đa 8 giờ**; sau **19:00** → TC block 30 phút
 * (chỉ khi giờ ra sau **19:30**), cùng cơ chế ca ngày thường nhưng mốc **19:00**.
 * **Tài xế tổng:** **Thứ 2** = ngày off (TC off ×2.0); **Thứ 7 & Chủ nhật** = ngày thường (không gộp hệ số CN).
 * Ca đêm không đổi.
 *
 * **Tách khỏi thống kê combo** (`getAttendanceComboFlags` trong `attendanceComboStats.js`): GC/TC và
 * dòng chính bảng lương tháng dựa trên `timeIn` / `timeOut` / `leaveType` (RTDB: gioVao/gioRa/loaiPhep) và `isAttendanceActualLeaveType`
 * (`payrollMonthlyCoefficientBuckets`, `hasPayrollLeaveType` trong file này), không đọc cờ KPI combo.
 */

// Cửa công khai — code nằm trong ./workingHours/* theo chủ đề; import từ file này, không import file con.
export {
  roundHoursToTenths,
  roundHoursToHundredths,
  formatPayrollHoursForDisplay,
  isNightShiftCaLamViec,
} from "./workingHours/core";
export {
  getOvertimeHoursFromGioRa,
  isEarlyArrivalFor0600PaperworkOvertime,
  isEarlyArrivalForNightShiftPaperworkOvertime,
  isNightOtPaperworkEligible,
  isEarlyArrivalForPaperworkOvertime,
  effectivePayrollEarlyOtPaperwork,
  getNightShiftEarlyPaperworkOvertimeHours,
  getEarlyPaperworkOvertimeHours,
} from "./workingHours/paperworkOvertime";
export {
  getNightShiftPayrollRegularHoursAndOtMinutes,
  getPayrollNightOtWindowHours22To06,
  getNightShiftTotalWindowHours22To05,
  getNightShiftPayrollOvertimeHours,
} from "./workingHours/nightShift";
export { getTaiXeOvertimeHoursFromGioRa } from "./workingHours/specialRegimes";
export {
  getAttendanceWorkingHoursHours,
  getNightShiftPayrollOffHolidayMergedHoursNumeric,
} from "./workingHours/dailyHours";
export { getPayrollHalfDayLeaveWorkedHours } from "./workingHours/cellHelpers";
export {
  LUNCH_OT_HOUR_OPTIONS,
  parseLunchOtHours,
  resolveDriverNightOtHoursForPayroll,
  getPayrollDayOvertimeHoursNumeric,
  getPayrollDayShiftOffHolidayMergedHoursNumeric,
  formatPayrollTableDayShiftOvertimeCell,
} from "./workingHours/overtime";
export {
  formatPayrollTableWorkingHoursCell,
  formatPayrollTableOffDayTcCell,
  formatPayrollTableHolidayDayWorkingCell,
  formatPayrollTableHolidayNightWorkingCell,
  formatPayrollTableNightShiftWorkingCell,
  formatPayrollTableNightShiftOffDayWorkingCell,
  formatPayrollTableNightShiftOvertimeCell,
} from "./workingHours/payrollCells";
export {
  formatPayrollTableTotalDayGcCell,
  getPayrollTableTotalNightGcHoursNumeric,
  formatPayrollTableTotalNightGcCell,
} from "./workingHours/dailyTotals";
