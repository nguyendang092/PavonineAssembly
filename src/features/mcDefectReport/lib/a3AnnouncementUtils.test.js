import { describe, expect, it } from "vitest";
import {
  buildA3EmployeePickerOptions,
  buildA3ErrorCountLookup,
  mergeAnnouncementEmployeeRows,
  removeA3ManualEmployeeEntry,
  sumA3ErrorCounts,
  updateA3ManualEmployeeErrorCount,
  upsertA3ManualEmployeeEntries,
} from "./a3AnnouncementUtils";
import {
  buildMcDefectA3ManualEmployeesPath,
  normalizeA3ManualEmployeeEntry,
} from "./a3ManualEmployeesFirebase";
import { MC_DEFECT_A3_MANUAL_PATH, MC_DEFECT_FILTER_ALL } from "./constants";

describe("normalizeA3ManualEmployeeEntry", () => {
  it("nhận chuỗi hoặc object, lỗi âm / không hợp lệ → 0", () => {
    expect(normalizeA3ManualEmployeeEntry(" Lê  Hà ")).toEqual({ employee: "Lê Hà", errorCount: 0 });
    expect(normalizeA3ManualEmployeeEntry({ employee: "An", errorCount: "-3" })).toEqual({
      employee: "An",
      errorCount: 0,
    });
    expect(normalizeA3ManualEmployeeEntry(null)).toEqual({ employee: "", errorCount: 0 });
  });
});

describe("buildMcDefectA3ManualEmployeesPath", () => {
  it("bộ phận ALL hoặc trống → all-departments", () => {
    expect(buildMcDefectA3ManualEmployeesPath("2026-05", MC_DEFECT_FILTER_ALL)).toBe(
      `${MC_DEFECT_A3_MANUAL_PATH}/2026-05/all-departments`,
    );
    expect(buildMcDefectA3ManualEmployeesPath("2026-05", "MC Line")).toBe(
      `${MC_DEFECT_A3_MANUAL_PATH}/2026-05/mc-line`,
    );
  });
});

describe("gộp nhân viên từ dữ liệu lỗi và nhập tay", () => {
  const fromData = [
    { employee: "An", errorCount: 5 },
    { employee: "Bình", errorCount: 2 },
  ];
  const manual = [{ employee: "an", errorCount: 1 }, "Chi"];

  it("picker: không trùng (không phân biệt hoa thường), nhập tay thắng tên hiển thị, sắp A–Z", () => {
    expect(buildA3EmployeePickerOptions(["An", "Bình"], manual)).toEqual(["an", "Bình", "Chi"]);
  });

  it("lookup số lỗi: nhập tay ghi đè số từ dữ liệu", () => {
    const lookup = buildA3ErrorCountLookup(fromData, manual);
    expect(lookup.get("an")).toBe(1);
    expect(lookup.get("bình")).toBe(2);
    expect(lookup.get("chi")).toBe(0);
  });

  it("mergeAnnouncementEmployeeRows: nhiều lỗi trước, bằng nhau thì A–Z", () => {
    expect(mergeAnnouncementEmployeeRows(fromData, manual)).toEqual([
      { employee: "Bình", errorCount: 2 },
      { employee: "an", errorCount: 1 },
      { employee: "Chi", errorCount: 0 },
    ]);
  });

  it("sumA3ErrorCounts bỏ qua số âm", () => {
    expect(sumA3ErrorCounts([{ employee: "A", errorCount: 2 }, { employee: "B", errorCount: -5 }, "C"])).toBe(2);
    expect(sumA3ErrorCounts(null)).toBe(0);
  });
});

describe("sửa danh sách nhập tay", () => {
  const prev = [
    { employee: "An", errorCount: 1 },
    { employee: "Bình", errorCount: 2 },
  ];

  it("upsert: thêm mới, cập nhật trùng tên, sắp A–Z", () => {
    expect(upsertA3ManualEmployeeEntries(prev, [{ employee: "an", errorCount: 4 }, "Chi"])).toEqual([
      { employee: "an", errorCount: 4 },
      { employee: "Bình", errorCount: 2 },
      { employee: "Chi", errorCount: 0 },
    ]);
  });

  it("remove không phân biệt hoa thường", () => {
    expect(removeA3ManualEmployeeEntry(prev, " AN ")).toEqual([{ employee: "Bình", errorCount: 2 }]);
  });

  it("update số lỗi, giá trị âm → 0", () => {
    expect(updateA3ManualEmployeeErrorCount(prev, "bình", 7)[1].errorCount).toBe(7);
    expect(updateA3ManualEmployeeErrorCount(prev, "An", -1)[0].errorCount).toBe(0);
  });
});
