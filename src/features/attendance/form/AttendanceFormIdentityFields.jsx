import { EMPLOYEE_REGIME } from "@/domain/hr/employeeRegime";
import {
  employeeModalFieldClass,
  employeeModalSelectFieldClass,
  employeeModalLabelClass,
} from "./attendanceEmployeeFormUi";

/** Cụm thông tin nhân viên của form điểm danh: họ tên, STT/MNV/MVT, giới tính, ngày vào làm, hợp đồng, chế độ, bộ phận. */
export default function AttendanceFormIdentityFields({
  employeeRegimeSelectValue,
  fieldsLocked,
  form,
  handleChange,
  handleEmployeeRegimeChange,
  isSeasonalAttendance,
  isViewOnly,
  t,
  tl,
}) {
  return (
    <>
      <div className="sm:col-span-2">
        <label className={employeeModalLabelClass}>
          {tl("fullName", "Họ và tên")}
        </label>
        <input
          type="text"
          name="hoVaTen"
          value={form.hoVaTen}
          onChange={handleChange}
          required
          disabled={fieldsLocked}
          className={employeeModalFieldClass}
        />
      </div>
      <div className="sm:col-span-2 grid min-w-0 grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-3">
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>{tl("stt", "STT")}</label>
          <input
            type="number"
            name="stt"
            value={form.stt}
            onChange={handleChange}
            disabled={fieldsLocked}
            className={employeeModalFieldClass}
          />
        </div>
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>
            {tl("mnv", "MNV")} *
          </label>
          <input
            type="text"
            name="mnv"
            value={form.mnv}
            onChange={handleChange}
            required
            disabled={fieldsLocked}
            className={employeeModalFieldClass}
          />
        </div>
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>{tl("mvt", "MVT")}</label>
          <input
            type="text"
            name="mvt"
            value={form.mvt}
            onChange={handleChange}
            disabled={fieldsLocked}
            className={employeeModalFieldClass}
          />
        </div>
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>
            {tl("gender", "Giới tính")}
          </label>
          <select
            name="gioiTinh"
            value={form.gioiTinh}
            onChange={handleChange}
            disabled={fieldsLocked}
            className={employeeModalSelectFieldClass}
          >
            <option value="YES">
              {isSeasonalAttendance
                ? tl("femaleLabel", "Nữ")
                : t("attendanceList.female")}
            </option>
            <option value="NO">
              {isSeasonalAttendance
                ? tl("maleLabel", "Nam")
                : t("attendanceList.male")}
            </option>
          </select>
        </div>
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:col-span-2 sm:gap-3">
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>
            {tl("joinDate", "Ngày vào làm")}
          </label>
          <input
            type="date"
            name="ngayVaoLam"
            value={form.ngayVaoLam}
            onChange={handleChange}
            disabled={fieldsLocked}
            className={`${employeeModalFieldClass} appearance-none`}
          />
        </div>
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>
            {tl("contractDateColumn", "Ngày HĐ")}
          </label>
          <input
            type="date"
            name="ngayHopDong"
            value={form.ngayHopDong}
            onChange={handleChange}
            disabled={fieldsLocked}
            className={`${employeeModalFieldClass} appearance-none`}
          />
        </div>
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:col-span-2 sm:grid-cols-3 sm:gap-3">
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>
            {tl("employeeRegimeField", "Chế độ nhân viên")}
          </label>
          <select
            value={employeeRegimeSelectValue}
            onChange={handleEmployeeRegimeChange}
            className={employeeModalSelectFieldClass}
            disabled={isViewOnly}
          >
            <option value="">
              {tl("employeeRegimePlaceholder", "— Chọn —")}
            </option>
            <option value={EMPLOYEE_REGIME.TAPVU}>
              {tl("employeeRegimeTapVu", "Tạp vụ")}
            </option>
            <option value={EMPLOYEE_REGIME.THAISAN}>
              {tl("employeeRegimeThaiSan", "Thai sản")}
            </option>
            <option value={EMPLOYEE_REGIME.TAIXE}>
              {tl("employeeRegimeTaiXe", "Tài xế")}
            </option>
            <option value={EMPLOYEE_REGIME.TAIXETONG}>
              {tl("employeeRegimeTaiXeTong", "Tài xế tổng")}
            </option>
          </select>
        </div>
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>
            {tl("departmentCode", "Mã BP")}
          </label>
          <input
            type="text"
            name="maBoPhan"
            value={form.maBoPhan}
            onChange={handleChange}
            disabled={fieldsLocked}
            className={employeeModalFieldClass}
          />
        </div>
        <div className="min-w-0">
          <label className={employeeModalLabelClass}>
            {tl("departmentRequired", "Bộ phận")}
          </label>
          <input
            type="text"
            name="boPhan"
            value={form.boPhan}
            onChange={handleChange}
            required
            disabled={fieldsLocked}
            className={employeeModalFieldClass}
          />
        </div>
      </div>
    </>
  );
}
