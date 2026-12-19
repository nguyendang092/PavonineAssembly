import { describe, expect, it } from "vitest";
import {
  S90D_DEFECT_COLUMNS,
  normalizeDefectCounts,
  sumDefectCounts,
} from "./s90dDefectColumns";

describe("s90dDefectColumns", () => {
  it("keeps a single loang màu column and adds GAP", () => {
    const keys = S90D_DEFECT_COLUMNS.map((column) => column.key);
    expect(keys).not.toContain("tape");
    expect(keys).toContain("stain");
    expect(keys.indexOf("gap")).toBe(keys.indexOf("stain") + 1);
    expect(
      S90D_DEFECT_COLUMNS.find((column) => column.key === "stain")?.vi,
    ).toBe("Lỗi loang màu");
    expect(S90D_DEFECT_COLUMNS.find((column) => column.key === "gap")?.vi).toBe(
      "Lỗi GAP",
    );
    expect(S90D_DEFECT_COLUMNS.find((column) => column.key === "color")?.vi).toBe(
      "Lỗi sai màu",
    );
    expect(
      S90D_DEFECT_COLUMNS.find((column) => column.key === "paintPeel"),
    ).toMatchObject({
      ko: "박리",
      vi: "Lỗi tróc sơn",
    });
    expect(keys.indexOf("paintPeel")).toBe(keys.indexOf("color") + 1);
  });

  it("adds Lỗi bề mặt DIA as the last column (old Excel files keep their positions)", () => {
    const last = S90D_DEFECT_COLUMNS[S90D_DEFECT_COLUMNS.length - 1];
    expect(last).toMatchObject({
      key: "diaSurface",
      vi: "Lỗi bề mặt DIA",
      ko: "DIA 표면 불량",
    });
    expect(normalizeDefectCounts({ diaSurface: 4 }).diaSurface).toBe(4);
    expect(normalizeDefectCounts({}).diaSurface).toBe(0);
  });

  it("merges legacy nhuộm (tape) into loang màu (stain)", () => {
    const counts = normalizeDefectCounts({ tape: 3, stain: 2, scratch: 1 });
    expect(counts.stain).toBe(5);
    expect(counts.scratch).toBe(1);
    expect(counts.tape).toBeUndefined();
    expect(counts.gap).toBe(0);
    expect(sumDefectCounts(counts)).toBe(6);
  });
});
