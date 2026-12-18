import { getAttendanceLeaveTypeRaw } from "@/domain/hr/gioVaoTypeOptions";
import { employeeHasPayrollOvertimeHours } from "@/domain/hr/dayMeta";
import { employeeRegimeWorkingHoursFlags } from "@/domain/hr/employeeRegime";
import { getAttendanceWorkingHoursHours } from "@/domain/hr/workingHours";
import {
  hasPayrollShortWorkHoursFlag,
  matchesPayrollMonthTimesheetPresenceFilter,
  PAYROLL_TIMESHEET_PRESENCE_FILTER,
  PAYROLL_SHORT_HOURS_FILTER,
} from "@/features/payroll/timesheet/payrollMonthTimesheetFilters";

export { matchesPayrollMonthTimesheetPresenceFilter, PAYROLL_TIMESHEET_PRESENCE_FILTER, PAYROLL_SHORT_HOURS_FILTER };

/** Có/không giờ công, loại phép, tăng ca & giờ công < 8 trên **một ngày** (bảng Xem giờ công). */
export function getAttendanceDayEmployeePresenceFlags(emp, dayCtx = {}) {
  const hasLeaveType = Boolean(
    String(getAttendanceLeaveTypeRaw(emp) ?? "").trim(),
  );
  const flags = employeeRegimeWorkingHoursFlags(emp);
  const hours = getAttendanceWorkingHoursHours(
    emp?.gioVao,
    emp?.gioRa,
    emp?.caLamViec,
    flags.includeTapVuInWorkingHours,
    flags.includeThaiSanInWorkingHours,
    flags.includeTaiXeInWorkingHours,
    flags.includeTaiXeTongInWorkingHours,
  );
  const hasWorkHours = Number.isFinite(hours) && hours > 0;
  const hasOvertime = employeeHasPayrollOvertimeHours(emp, dayCtx);
  const hasShortHours = hasPayrollShortWorkHoursFlag(
    hours,
    getAttendanceLeaveTypeRaw(emp),
  );
  return {
    hasWorkHours,
    hasLeaveType,
    hasLeaveTypeNone: !hasLeaveType,
    leaveTypeRaw: getAttendanceLeaveTypeRaw(emp),
    hasOvertime,
    hasShortHours,
  };
}
