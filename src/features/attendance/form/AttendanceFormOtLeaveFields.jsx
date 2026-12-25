import {
  getAttendanceLeaveTypeColorCss,
  isAttendanceLoaiPhepAllowsClockTimes,
} from "@/domain/hr/gioVaoTypeOptions";
import { LUNCH_OT_HOUR_OPTIONS } from "@/domain/hr/workingHours";
import { findGioVaoTypeOptionMatch } from "./attendanceGioVaoModalHelpers";
import { ATTENDANCE_EMP } from "@/domain/hr/employeeFields";
import {
  employeeModalLabelClass,
  employeeModalOtRowFieldClass,
  employeeModalOtRowColClass,
  LOAI_PHEP_OPTION_ELEMENTS,
} from "./attendanceEmployeeFormUi";

/** Cụm tăng ca trưa / phút tăng ca tài xế và loại phép của form điểm danh. */
export default function AttendanceFormOtLeaveFields({
  fieldsLocked,
  form,
  handleChange,
  handleLoaiPhepSelect,
  hasClockInTime,
  isViewOnly,
  lunchOtLocked,
  showDriverOtMinutesField,
  tl,
}) {
  return (
    <>
      <div
        className={`grid min-w-0 items-end gap-1.5 sm:col-span-2 sm:gap-3 ${
          showDriverOtMinutesField
            ? "grid-cols-2 md:grid-cols-4"
            : "grid-cols-1 sm:grid-cols-2"
        }`}
      >
        <div className={employeeModalOtRowColClass}>
          <label className={employeeModalLabelClass}>
            {tl("lunchOvertimeHours", "Thời gian TC trưa")}
          </label>
          <select
            name={ATTENDANCE_EMP.LUNCH_OT_HOURS}
            value={
              form[ATTENDANCE_EMP.LUNCH_OT_HOURS] === "" ||
              form[ATTENDANCE_EMP.LUNCH_OT_HOURS] == null
                ? ""
                : String(form[ATTENDANCE_EMP.LUNCH_OT_HOURS])
            }
            onChange={handleChange}
            disabled={lunchOtLocked}
            className={employeeModalOtRowFieldClass}
          >
            <option value="">
              {tl("lunchOvertimePlaceholder", "— Không chọn —")}
            </option>
            {LUNCH_OT_HOUR_OPTIONS.map((h) => (
              <option key={h} value={String(h)}>
                {h}
              </option>
            ))}
          </select>
        </div>
        {showDriverOtMinutesField ? (
          <>
            <div className={employeeModalOtRowColClass}>
              <label className={employeeModalLabelClass}>
                {tl("driverOvertimeMinutes", "Thời gian TC - ca ngày")}
              </label>
              <input
                type="number"
                min="0"
                step="1"
                name={ATTENDANCE_EMP.DRIVER_OT_MINUTES}
                value={
                  form[ATTENDANCE_EMP.DRIVER_OT_MINUTES] === "" ||
                  form[ATTENDANCE_EMP.DRIVER_OT_MINUTES] == null
                    ? ""
                    : String(form[ATTENDANCE_EMP.DRIVER_OT_MINUTES])
                }
                onChange={handleChange}
                disabled={fieldsLocked}
                placeholder={tl("driverOvertimeMinutesPlaceholder", "VD: 60")}
                className={employeeModalOtRowFieldClass}
              />
            </div>
            <div className={employeeModalOtRowColClass}>
              <label className={employeeModalLabelClass}>
                {tl("driverNightOvertimeMinutes", "Thời gian TC - ca đêm")}
              </label>
              <input
                type="number"
                min="0"
                step="1"
                name={ATTENDANCE_EMP.DRIVER_NIGHT_OT_MINUTES}
                value={
                  form[ATTENDANCE_EMP.DRIVER_NIGHT_OT_MINUTES] === "" ||
                  form[ATTENDANCE_EMP.DRIVER_NIGHT_OT_MINUTES] == null
                    ? ""
                    : String(form[ATTENDANCE_EMP.DRIVER_NIGHT_OT_MINUTES])
                }
                onChange={handleChange}
                disabled={fieldsLocked}
                placeholder={tl(
                  "driverNightOvertimeMinutesPlaceholder",
                  "VD: 60",
                )}
                className={employeeModalOtRowFieldClass}
              />
            </div>
          </>
        ) : null}
        <div className={employeeModalOtRowColClass}>
          <label className={employeeModalLabelClass}>
            {tl("leaveTypeColumn", "Loại phép")}
          </label>
          <select
            value={String(form[ATTENDANCE_EMP.LEAVE_TYPE] ?? "").trim()}
            onChange={handleLoaiPhepSelect}
            disabled={isViewOnly}
            className={employeeModalOtRowFieldClass}
            style={{
              color:
                getAttendanceLeaveTypeColorCss(
                  form[ATTENDANCE_EMP.LEAVE_TYPE],
                ) || undefined,
            }}
          >
            <option value="" className="text-slate-500">
              {tl("leaveTypePlaceholder", "— Không chọn —")}
            </option>
            {(() => {
              const raw = String(form[ATTENDANCE_EMP.LEAVE_TYPE] ?? "").trim();
              const isStd = Boolean(findGioVaoTypeOptionMatch(raw));
              return !isStd && raw ? (
                <option
                  value={raw}
                  style={{
                    color: getAttendanceLeaveTypeColorCss(raw) || "#dc2626",
                  }}
                >
                  {raw} {tl("leaveTypeCurrentValue", "(giá trị hiện tại)")}
                </option>
              ) : null;
            })()}
            {LOAI_PHEP_OPTION_ELEMENTS}
          </select>
        </div>
      </div>
      {hasClockInTime &&
      !isAttendanceLoaiPhepAllowsClockTimes(form[ATTENDANCE_EMP.LEAVE_TYPE]) ? (
        <p className="sm:col-span-2 mt-0 text-[10px] leading-tight text-amber-700 dark:text-amber-300">
          {tl(
            "loaiPhepClearsTimeInOnSelect",
            "Đã có giờ vào — chọn loại phép (trừ VT, 1/2PN) sẽ xóa giờ vào/ra khi lưu.",
          )}
        </p>
      ) : null}
    </>
  );
}
