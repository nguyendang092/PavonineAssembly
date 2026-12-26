/**
 * Trừ phép năm trên trình duyệt khi sửa điểm danh — nơi DUY NHẤT trừ phép theo từng lần ghi.
 * Cloud Function chỉ tính lại toàn bộ lúc 0h (functions/README.md), nên không bị trừ 2 lần.
 * Chỉ áp dụng cho root điểm danh chính (không thời vụ).
 */
export function shouldClientSyncAnnualLeaveForAttendanceRoot(attendanceRootPath) {
  return attendanceRootPath === "attendance";
}
