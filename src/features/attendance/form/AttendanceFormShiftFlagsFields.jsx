import { ATTENDANCE_CA_LAM_VIEC_OPTIONS } from "./attendanceCaLamViecOptions";
import {
  isDuocNghiBuExplicitlyNo,
  isBoPhanChuaDung,
} from "@/domain/hr/dayMeta";
import { ATTENDANCE_EMP } from "@/domain/hr/employeeFields";
import {
  employeeModalSelectFieldClass,
  employeeModalLabelClass,
} from "./attendanceEmployeeFormUi";

/** Cụm ca làm việc và các cờ của form điểm danh: bộ phận chưa dùng, nghỉ bù, nền vàng TC, check loại phép. */
export default function AttendanceFormShiftFlagsFields({
  canEditCompensatoryLeave,
  canEditOtCheck,
  dayIsCompensatory,
  form,
  isViewOnly,
  leaveTypeCheckDisabled,
  leaveTypeCheckOn,
  leaveTypeCheckPurplePreview,
  otCheckFieldDisabled,
  otCheckOn,
  setForm,
  tl,
}) {
  return (
    <>
      <div className="sm:col-span-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3 sm:gap-3">
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>
            {tl("workShift", "Ca làm việc")}
            <span className="ml-1 font-normal normal-case tracking-normal text-[10px] text-slate-500 dark:text-slate-400">
              (S1 ngày, S2 đêm)
            </span>
          </label>
          <select
            name={ATTENDANCE_EMP.SHIFT}
            value={form[ATTENDANCE_EMP.SHIFT] ?? ""}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                [ATTENDANCE_EMP.SHIFT]: e.target.value,
              }))
            }
            disabled={isViewOnly}
            className={employeeModalSelectFieldClass}
          >
            <option value="">{tl("chooseShift", "Chọn ca")}</option>
            {(() => {
              const raw = String(form[ATTENDANCE_EMP.SHIFT] ?? "").trim();
              const isStd = ATTENDANCE_CA_LAM_VIEC_OPTIONS.some(
                (o) => o.value === raw,
              );
              return !isStd && raw ? (
                <option value={raw}>
                  {raw} {tl("shiftCurrentValue", "(giá trị hiện tại)")}
                </option>
              ) : null;
            })()}
            {ATTENDANCE_CA_LAM_VIEC_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label
            htmlFor="departmentCheckConfirmed"
            className={employeeModalLabelClass}
          >
            {tl("departmentCheckTitle", "Kiểm tra bộ phận")}
          </label>
          <select
            id="departmentCheckConfirmed"
            name="boPhanChuaDung"
            value={isBoPhanChuaDung(form.boPhanChuaDung) ? "NO" : "YES"}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                boPhanChuaDung: e.target.value === "NO" ? "YES" : "",
              }))
            }
            disabled={isViewOnly}
            className={employeeModalSelectFieldClass}
          >
            <option value="YES">{tl("departmentCheckYes", "ĐÚNG")}</option>
            <option value="NO">{tl("departmentCheckNo", "SAI")}</option>
          </select>
        </div>
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>
            {tl("compensatoryLeaveField", "Nghỉ bù")}
          </label>
          <select
            name="duocNghiBu"
            value={
              !dayIsCompensatory
                ? ""
                : isDuocNghiBuExplicitlyNo(form.duocNghiBu)
                  ? "NO"
                  : "YES"
            }
            disabled={
              !dayIsCompensatory || isViewOnly || !canEditCompensatoryLeave
            }
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                duocNghiBu: e.target.value === "NO" ? "NO" : "YES",
              }))
            }
            className={employeeModalSelectFieldClass}
          >
            <option value="NO">{tl("compensatoryLeaveNo", "Không")}</option>
            <option value="YES">{tl("compensatoryLeaveYes", "Có")}</option>
          </select>
        </div>
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:col-span-2 sm:gap-3">
        <div className="min-w-0">
          <label
            htmlFor="hoVaTenNenVangCheck"
            className={employeeModalLabelClass}
          >
            {tl("hoVaTenYellowBg", "Check tăng ca")}
          </label>
          <label
            className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border-2 px-2 py-1 transition ${
              otCheckOn
                ? "border-amber-300 bg-amber-50 dark:border-amber-600/60 dark:bg-amber-950/30"
                : "border-brand-200 bg-white dark:border-brand-800 dark:bg-slate-950"
            } ${isViewOnly || !canEditOtCheck || otCheckFieldDisabled ? "cursor-not-allowed opacity-60" : "hover:border-amber-300"}`}
          >
            <input
              id="hoVaTenNenVangCheck"
              type="checkbox"
              checked={otCheckOn}
              disabled={isViewOnly || !canEditOtCheck || otCheckFieldDisabled}
              onChange={(e) => {
                const checked = e.target.checked;
                setForm((prev) => {
                  const leaveType = String(
                    prev[ATTENDANCE_EMP.LEAVE_TYPE] ?? "",
                  ).trim();
                  return {
                    ...prev,
                    [ATTENDANCE_EMP.NAME_YELLOW_BG]: checked ? "YES" : "",
                    ...(checked && !leaveType
                      ? { [ATTENDANCE_EMP.LEAVE_TYPE_CHECK]: "" }
                      : {}),
                  };
                });
              }}
              className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 accent-amber-500"
            />
            <span className="text-xs font-bold leading-tight text-slate-800 dark:text-slate-100">
              {otCheckOn
                ? tl("compensatoryLeaveYes", "Có")
                : tl("compensatoryLeaveNo", "Không")}
            </span>
          </label>
        </div>
        <div className="min-w-0">
          <label htmlFor="loaiPhepCheck" className={employeeModalLabelClass}>
            {tl("leaveTypeCheckLabel", "Check loại phép")}
          </label>
          <label
            className={`flex min-h-9 items-center gap-2 rounded-lg border-2 px-2 py-1 transition ${
              leaveTypeCheckPurplePreview
                ? "border-brand-200 bg-brand-50 dark:border-brand-600/60 dark:bg-brand-800/30"
                : leaveTypeCheckOn
                  ? "border-amber-300 bg-amber-50 dark:border-amber-600/60 dark:bg-amber-950/30"
                  : "border-brand-200 bg-white dark:border-brand-800 dark:bg-slate-950"
            } ${
              leaveTypeCheckDisabled
                ? "cursor-not-allowed opacity-60"
                : "cursor-pointer hover:border-brand-200"
            }`}
          >
            <input
              id="loaiPhepCheck"
              type="checkbox"
              checked={leaveTypeCheckOn}
              disabled={leaveTypeCheckDisabled}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  [ATTENDANCE_EMP.LEAVE_TYPE_CHECK]: e.target.checked
                    ? "YES"
                    : "",
                }))
              }
              className={`h-3.5 w-3.5 shrink-0 rounded border-slate-300 ${
                leaveTypeCheckPurplePreview
                  ? "accent-brand-600"
                  : "accent-amber-500"
              }`}
            />
            <span className="text-xs font-bold leading-tight text-slate-800 dark:text-slate-100">
              {leaveTypeCheckOn
                ? tl("compensatoryLeaveYes", "Có")
                : tl("compensatoryLeaveNo", "Không")}
            </span>
          </label>
        </div>
      </div>
    </>
  );
}
