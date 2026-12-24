import { describe, expect, it } from "vitest";
import {
  ATTENDANCE_LOAI_PHEP_OPTIONS,
  isAttendanceLoaiPhepAllowsClockTimes,
} from "@/domain/hr/gioVaoTypeOptions";
import { ATTENDANCE_EMP } from "@/domain/hr/employeeFields";
import {
  applyLegacyIncludeTsNvAndCanonicalPhep,
  attendanceExistingRawFromListRow,
  buildAttendanceFormState,
  EMPTY_EMPLOYEE_FORM,
} from "./attendanceEmployeeFormState";

const fullDayLeave = ATTENDANCE_LOAI_PHEP_OPTIONS.find(
  (opt) => !isAttendanceLoaiPhepAllowsClockTimes(opt.value),
).value;

describe("buildAttendanceFormState", () => {
  it("trả bản sao form rỗng khi chưa có bản ghi", () => {
    const state = buildAttendanceFormState(null, {
      dayIsCompensatory: false,
      attendanceRootPath: "attendance",
    });
    expect(state).toEqual(EMPTY_EMPLOYEE_FORM);
    expect(state).not.toBe(EMPTY_EMPLOYEE_FORM);
  });

  it("giữ giá trị bản ghi và bỏ id rỗng", () => {
    const state = buildAttendanceFormState(
      { [ATTENDANCE_EMP.MNV]: "160701", [ATTENDANCE_EMP.TIME_IN]: "07:25" },
      { dayIsCompensatory: false, attendanceRootPath: "attendance" },
    );
    expect(state.id).toBe("");
    expect(state[ATTENDANCE_EMP.MNV]).toBe("160701");
    expect(state[ATTENDANCE_EMP.TIME_IN]).toBe("07:25");
  });
});

describe("applyLegacyIncludeTsNvAndCanonicalPhep", () => {
  it("map cờ cũ includeTsNvInWorkingHours sang tạp vụ + thai sản", () => {
    const out = applyLegacyIncludeTsNvAndCanonicalPhep({
      includeTsNvInWorkingHours: "yes",
    });
    expect(out.includeTapVuInWorkingHours).toBe("YES");
    expect(out.includeThaiSanInWorkingHours).toBe("YES");
  });

  it("có giờ vào thì bỏ loại phép cả ngày", () => {
    const out = applyLegacyIncludeTsNvAndCanonicalPhep({
      [ATTENDANCE_EMP.TIME_IN]: "07:30",
      [ATTENDANCE_EMP.TIME_OUT]: "17:00",
      [ATTENDANCE_EMP.LEAVE_TYPE]: fullDayLeave,
    });
    expect(out[ATTENDANCE_EMP.LEAVE_TYPE]).toBe("");
    expect(out[ATTENDANCE_EMP.TIME_IN]).toBe("07:30");
    expect(out[ATTENDANCE_EMP.TIME_OUT]).toBe("17:00");
  });

  it("loại phép cả ngày không có giờ vào thì xoá giờ ra", () => {
    const out = applyLegacyIncludeTsNvAndCanonicalPhep({
      [ATTENDANCE_EMP.TIME_IN]: "",
      [ATTENDANCE_EMP.TIME_OUT]: "17:00",
      [ATTENDANCE_EMP.LEAVE_TYPE]: fullDayLeave,
    });
    expect(out[ATTENDANCE_EMP.LEAVE_TYPE]).toBe(fullDayLeave);
    expect(out[ATTENDANCE_EMP.TIME_OUT]).toBe("");
  });
});

describe("attendanceExistingRawFromListRow", () => {
  it("bỏ firebaseKey, không sửa dòng gốc", () => {
    const row = { firebaseKey: "k1", mnv: "1" };
    expect(attendanceExistingRawFromListRow(row)).toEqual({ mnv: "1" });
    expect(row.firebaseKey).toBe("k1");
  });

  it("dòng không hợp lệ trả object rỗng", () => {
    expect(attendanceExistingRawFromListRow(null)).toEqual({});
  });
});
