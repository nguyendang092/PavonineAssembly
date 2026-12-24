/**
 * Trạng thái form "Thêm / sửa điểm danh": chuẩn hoá bản ghi từ snapshot thành giá trị form.
 * Hàm thuần — tách khỏi `AttendanceEmployeeFormModal.jsx` để kiểm thử riêng.
 */
import {
  isAttendanceGioVaoClockTime,
  isAttendanceLoaiPhepAllowsClockTimes,
} from "@/domain/hr/gioVaoTypeOptions";
import {
  normalizeBoPhanChuaDungForForm,
  normalizeDuocNghiBuForForm,
  normalizeHoVaTenYellowHighlightForForm,
  normalizeLeaveTypeCheckForForm,
} from "@/domain/hr/dayMeta";
import { isSeasonalAttendanceRoot } from "@/domain/hr/seasonalStt";
import { normalizeAttendanceGioiTinhValue } from "@/domain/hr/gender";
import { ATTENDANCE_EMP } from "@/domain/hr/employeeFields";
import { canonicalAttendanceLoaiPhep } from "./attendanceGioVaoModalHelpers";

/**
 * Map legacy `includeTsNvInWorkingHours` + chuẩn hóa `loaiPhep` khi mở form từ snapshot.
 */
export function applyLegacyIncludeTsNvAndCanonicalPhep(record) {
  const merged = { ...record };
  const legacyIncludeTsNv =
    String(merged.includeTsNvInWorkingHours ?? "")
      .trim()
      .toUpperCase() === "YES";
  if (legacyIncludeTsNv) {
    if (!merged.includeTapVuInWorkingHours) {
      merged.includeTapVuInWorkingHours = "YES";
    }
    if (!merged.includeThaiSanInWorkingHours) {
      merged.includeThaiSanInWorkingHours = "YES";
    }
  }
  let gioVao = String(merged[ATTENDANCE_EMP.TIME_IN] ?? "").trim();
  let gioRa = String(merged[ATTENDANCE_EMP.TIME_OUT] ?? "").trim();
  const loaiPhepCanon = canonicalAttendanceLoaiPhep(
    merged[ATTENDANCE_EMP.LEAVE_TYPE],
  );
  const allowsClockWithLeave =
    isAttendanceLoaiPhepAllowsClockTimes(loaiPhepCanon);
  let loaiPhep = loaiPhepCanon;
  if (isAttendanceGioVaoClockTime(gioVao) && !allowsClockWithLeave) {
    loaiPhep = "";
  }
  if (loaiPhep && !allowsClockWithLeave) {
    gioVao = "";
    gioRa = "";
  }
  return {
    ...merged,
    [ATTENDANCE_EMP.TIME_IN]: gioVao,
    [ATTENDANCE_EMP.TIME_OUT]: gioRa,
    [ATTENDANCE_EMP.LEAVE_TYPE]: loaiPhep,
  };
}

/** Dùng snapshot bảng thay `get()` trước khi sửa — giảm 1 round-trip Firebase. */
export function attendanceExistingRawFromListRow(row) {
  if (!row || typeof row !== "object") return {};
  const raw = { ...row };
  delete raw.firebaseKey;
  return raw;
}

export const EMPTY_EMPLOYEE_FORM = {
  id: "",
  [ATTENDANCE_EMP.STT]: "",
  [ATTENDANCE_EMP.MNV]: "",
  [ATTENDANCE_EMP.MVT]: "",
  [ATTENDANCE_EMP.EMPLOYEE_NAME]: "",
  [ATTENDANCE_EMP.GENDER]: "YES",
  [ATTENDANCE_EMP.JOIN_DATE]: "",
  [ATTENDANCE_EMP.CONTRACT_DATE]: "",
  [ATTENDANCE_EMP.DEPT_CODE]: "",
  [ATTENDANCE_EMP.DEPARTMENT]: "",
  [ATTENDANCE_EMP.TIME_IN]: "",
  [ATTENDANCE_EMP.LEAVE_TYPE]: "",
  [ATTENDANCE_EMP.TIME_OUT]: "",
  [ATTENDANCE_EMP.LUNCH_OT_HOURS]: "",
  [ATTENDANCE_EMP.DRIVER_OT_MINUTES]: "",
  [ATTENDANCE_EMP.DRIVER_NIGHT_OT_MINUTES]: "",
  [ATTENDANCE_EMP.SHIFT]: "",
  [ATTENDANCE_EMP.COMP_LEAVE_ALLOWED]: "",
  /** Firebase: `attendance/{ngày}/{key}/boPhanChuaDung` — `"YES"` = sai bộ phận. */
  [ATTENDANCE_EMP.DEPT_WRONG_FLAG]: "",
  /** Firebase: `hoVaTenNenVang` — `"YES"` = tô nền cả dòng (check tăng ca). */
  [ATTENDANCE_EMP.NAME_YELLOW_BG]: "",
  /** Firebase: `loaiPhepCheck` — `"YES"` = tô nền cả dòng (check loại phép). */
  [ATTENDANCE_EMP.LEAVE_TYPE_CHECK]: "",
  includeTapVuInWorkingHours: "",
  includeThaiSanInWorkingHours: "",
  includeTaiXeInWorkingHours: "",
  includeTaiXeTongInWorkingHours: "",
};

export function buildAttendanceFormState(
  initialRecord,
  { dayIsCompensatory, attendanceRootPath },
) {
  if (!initialRecord || typeof initialRecord !== "object") {
    return { ...EMPTY_EMPLOYEE_FORM };
  }
  const merged = applyLegacyIncludeTsNvAndCanonicalPhep({
    ...EMPTY_EMPLOYEE_FORM,
    ...initialRecord,
    ...(initialRecord.id ? {} : { id: "" }),
  });
  merged.duocNghiBu = normalizeDuocNghiBuForForm(
    dayIsCompensatory,
    merged.duocNghiBu,
  );
  merged.boPhanChuaDung = normalizeBoPhanChuaDungForForm(merged.boPhanChuaDung);
  merged[ATTENDANCE_EMP.NAME_YELLOW_BG] =
    normalizeHoVaTenYellowHighlightForForm(
      merged[ATTENDANCE_EMP.NAME_YELLOW_BG],
    );
  merged[ATTENDANCE_EMP.LEAVE_TYPE_CHECK] = normalizeLeaveTypeCheckForForm(
    merged[ATTENDANCE_EMP.LEAVE_TYPE_CHECK],
  );
  if (isSeasonalAttendanceRoot(attendanceRootPath)) {
    merged.stt = merged.sttThoiVu ?? "";
    merged.gioiTinh =
      normalizeAttendanceGioiTinhValue(merged.gioiTinh) ||
      merged.gioiTinh ||
      "YES";
  }
  return merged;
}
