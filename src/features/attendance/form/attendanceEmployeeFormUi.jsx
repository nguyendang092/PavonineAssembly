/** Class và option dùng chung cho form điểm danh nhân viên và các cụm trường của nó. */
import { cx, inputClass, labelSmClass } from "@/components/ui/uiClasses";
import {
  ATTENDANCE_LOAI_PHEP_OPTIONS,
  getAttendanceLeaveTypeColorCss,
} from "@/domain/hr/gioVaoTypeOptions";

export const employeeModalFieldClass = cx(inputClass, "font-medium");
export const employeeModalSelectFieldClass = `${employeeModalFieldClass} appearance-none`;
export const employeeModalLabelClass = labelSmClass;
export const employeeModalOtRowFieldClass = `${employeeModalFieldClass} box-border appearance-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`;
export const employeeModalOtRowColClass = "flex min-w-0 flex-col gap-0.5";
export const employeeModalClearTimeButtonClass =
  "shrink-0 min-w-[4.25rem] rounded-lg border-2 border-slate-300 bg-slate-100 px-2 py-1 text-[10px] font-bold leading-tight text-slate-700 transition hover:bg-slate-200 disabled:pointer-events-none disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

export const LOAI_PHEP_OPTION_ELEMENTS = ATTENDANCE_LOAI_PHEP_OPTIONS.map(
  ({ value, shortLabel }) => (
    <option
      key={value}
      value={value}
      style={{ color: getAttendanceLeaveTypeColorCss(shortLabel) }}
    >
      {shortLabel} — {value}
    </option>
  ),
);
