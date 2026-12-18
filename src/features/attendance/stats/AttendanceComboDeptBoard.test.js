import { describe, expect, it } from "vitest";
import { comboPresenceRate, formatComboShare, nextSort, sortRows } from "./AttendanceComboDeptBoard";

const rows = [
  { department: "MC", total: 10, checkedIn: 9, late: 1 },
  { department: "Assy", total: 20, checkedIn: 12, late: 4 },
  { department: "Kho", total: 5, checkedIn: 5, late: 0 },
];

describe("AttendanceComboDeptBoard sorting", () => {
  it("cycles first direction → reverse → default", () => {
    const a = nextSort(null, "late", "desc");
    expect(a).toEqual({ key: "late", dir: "desc" });
    const b = nextSort(a, "late", "desc");
    expect(b).toEqual({ key: "late", dir: "asc" });
    expect(nextSort(b, "late", "desc")).toBeNull();
    expect(nextSort(b, "total", "desc")).toEqual({ key: "total", dir: "desc" });
  });

  it("keeps data order when unsorted and sorts by presence rate / metric / name", () => {
    expect(sortRows(rows, null)).toBe(rows);
    expect(sortRows(rows, { key: "presence", dir: "asc" }).map((r) => r.department)).toEqual([
      "Assy",
      "MC",
      "Kho",
    ]);
    expect(sortRows(rows, { key: "late", dir: "desc" }).map((r) => r.department)).toEqual([
      "Assy",
      "MC",
      "Kho",
    ]);
    expect(sortRows(rows, { key: "department", dir: "asc" }).map((r) => r.department)).toEqual([
      "Assy",
      "Kho",
      "MC",
    ]);
  });

  it("formats share and presence", () => {
    expect(comboPresenceRate({ total: 0 })).toBe(0);
    expect(formatComboShare(12, 20)).toBe("60%");
    expect(formatComboShare(1, 3)).toBe("33.3%");
  });
});
