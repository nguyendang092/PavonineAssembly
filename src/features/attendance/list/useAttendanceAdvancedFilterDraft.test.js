import { describe, expect, it } from "vitest";
import {
  advancedFiltersEqual,
  cloneAdvancedFilters,
} from "./useAttendanceAdvancedFilterDraft";

describe("attendance advanced filter draft helpers", () => {
  it("cloneAdvancedFilters copies arrays", () => {
    const source = {
      departmentListFilter: ["A", "B"],
      loaiPhepFilter: ["PN"],
      joinDateYearFilter: "2024",
      joinDateMonthFilter: "03",
    };
    const cloned = cloneAdvancedFilters(source);
    expect(cloned).toEqual(source);
    expect(cloned.departmentListFilter).not.toBe(source.departmentListFilter);
  });

  it("advancedFiltersEqual detects draft changes", () => {
    const applied = cloneAdvancedFilters({
      departmentListFilter: ["SX"],
      loaiPhepFilter: [],
      joinDateYearFilter: "",
      joinDateMonthFilter: "",
    });
    const draft = cloneAdvancedFilters(applied);
    expect(advancedFiltersEqual(applied, draft)).toBe(true);
    draft.departmentListFilter.push("HR");
    expect(advancedFiltersEqual(applied, draft)).toBe(false);
  });
});
