import { normalizeTimeForHtmlInput } from "./attendanceGioVaoModalHelpers";
import { ATTENDANCE_EMP } from "@/domain/hr/employeeFields";
import {
  employeeModalFieldClass,
  employeeModalLabelClass,
  employeeModalClearTimeButtonClass,
} from "./attendanceEmployeeFormUi";

/** Cụm giờ vào / giờ ra của form điểm danh (kèm nút xoá giờ). */
export default function AttendanceFormClockFields({
  clockTimesDisabled,
  fieldsLocked,
  form,
  handleGioVaoTimeInput,
  setForm,
  tl,
}) {
  return (
    <>
      <div className="grid min-w-0 grid-cols-1 gap-x-3 gap-y-2 sm:col-span-2 sm:grid-cols-2">
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>
            {tl("timeIn", "Giờ vào")}
          </label>
          <div className="flex min-w-0 flex-nowrap items-stretch gap-1.5 sm:gap-2">
            <input
              type="time"
              value={
                normalizeTimeForHtmlInput(form[ATTENDANCE_EMP.TIME_IN]) || ""
              }
              onChange={handleGioVaoTimeInput}
              disabled={fieldsLocked || clockTimesDisabled}
              className={`${employeeModalFieldClass} min-w-0 flex-1${
                clockTimesDisabled ? " cursor-not-allowed opacity-60" : ""
              }`}
              aria-disabled={fieldsLocked || clockTimesDisabled}
            />
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  [ATTENDANCE_EMP.TIME_IN]: "",
                }))
              }
              disabled={
                fieldsLocked ||
                clockTimesDisabled ||
                !String(form[ATTENDANCE_EMP.TIME_IN] ?? "").trim()
              }
              className={employeeModalClearTimeButtonClass}
              title={tl("timeInClearHint", "Xóa giờ vào (để trống)")}
            >
              {tl("clearTimeIn", "Xóa giờ vào")}
            </button>
          </div>
          {clockTimesDisabled ? (
            <p className="mt-0.5 text-[10px] leading-tight text-slate-600 dark:text-slate-400">
              {tl(
                "timeInDisabledWhenLeaveType",
                "Đã chọn loại phép — xóa loại phép để nhập giờ vào/ra (trừ 1/2PN).",
              )}
            </p>
          ) : null}
        </div>
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>
            {tl("timeOut", "Giờ ra")}
          </label>
          <div className="flex min-w-0 flex-nowrap items-stretch gap-1.5 sm:gap-2">
            <input
              type="time"
              name={ATTENDANCE_EMP.TIME_OUT}
              value={
                normalizeTimeForHtmlInput(form[ATTENDANCE_EMP.TIME_OUT]) || ""
              }
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  [ATTENDANCE_EMP.TIME_OUT]: e.target.value || "",
                }))
              }
              disabled={fieldsLocked || clockTimesDisabled}
              className={`${employeeModalFieldClass} min-w-0 flex-1${
                clockTimesDisabled ? " cursor-not-allowed opacity-60" : ""
              }`}
              aria-disabled={fieldsLocked || clockTimesDisabled}
            />
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  [ATTENDANCE_EMP.TIME_OUT]: "",
                }))
              }
              disabled={
                fieldsLocked ||
                clockTimesDisabled ||
                !String(form[ATTENDANCE_EMP.TIME_OUT] ?? "").trim()
              }
              className={employeeModalClearTimeButtonClass}
              title={tl("timeOutClearHint", "Xóa thời gian ra (để trống)")}
            >
              {tl("clearTimeOut", "Xóa giờ ra")}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
