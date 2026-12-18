import { describe, expect, it } from "vitest";
import {
  buildRangeDateKeys,
  mergeProductSummaries,
  monthKeysForDateKeys,
  orderedProcessRows,
  percentChange,
  rankDefects,
  summarizeProductRange,
} from "./homeDashboardData";

const row = (process, totalQty, ngQty, defects = {}) => ({
  process,
  totalQty,
  okQty: totalQty - ngQty,
  ngQty,
  defects,
});

describe("homeDashboardData", () => {
  it("buildRangeDateKeys đi lùi qua ranh giới tháng", () => {
    expect(buildRangeDateKeys("2026-12-02", 4)).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
    ]);
    expect(monthKeysForDateKeys(buildRangeDateKeys("2026-12-02", 4))).toEqual([
      "2026-11",
      "2026-12",
    ]);
  });

  it("percentChange trả null khi kỳ trước bằng 0", () => {
    expect(percentChange(120, 100)).toBeCloseTo(20);
    expect(percentChange(5, 0)).toBeNull();
  });

  it("summarizeProductRange cộng mọi công đoạn, chỉ trong khoảng ngày", () => {
    const dailies = [
      {
        dateKey: "2026-12-01",
        processRows: [
          row("PRESS", 100, 4, { scratch: 3, dent: 1 }),
          row("ASSEMBLY", 90, 2, { scratch: 2 }),
        ],
      },
      { dateKey: "2026-12-02", processRows: [row("PRESS", 50, 1, { dent: 1 })] },
      { dateKey: "2026-11-30", processRows: [row("PRESS", 999, 9)] },
    ];
    const summary = summarizeProductRange(dailies, ["2026-12-01", "2026-12-02"]);
    expect(summary.totalQty).toBe(240);
    expect(summary.ngQty).toBe(7);
    expect(summary.okQty).toBe(233);
    expect(summary.defects.scratch).toBe(5);
    expect(summary.defects.dent).toBe(2);
    expect(summary.byProcess.PRESS).toEqual({ totalQty: 150, ngQty: 5 });
    expect(summary.daily.map((d) => d.totalQty)).toEqual([190, 50]);
  });

  it("mergeProductSummaries cộng theo ngày và công đoạn", () => {
    const keys = ["2026-12-01"];
    const a = summarizeProductRange(
      [{ dateKey: keys[0], processRows: [row("PRESS", 10, 1, { burr: 1 })] }],
      keys,
    );
    const b = summarizeProductRange(
      [{ dateKey: keys[0], processRows: [row("CNC", 20, 2, { burr: 2 })] }],
      keys,
    );
    const merged = mergeProductSummaries([a, b]);
    expect(merged.totalQty).toBe(30);
    expect(merged.defects.burr).toBe(3);
    expect(merged.daily[0].ngQty).toBe(3);
    expect(orderedProcessRows(merged.byProcess).map((r) => r.process)).toEqual([
      "PRESS",
      "CNC",
    ]);
    expect(
      orderedProcessRows(merged.byProcess, ["CNC", "PRESS"]).map((r) => r.process),
    ).toEqual(["CNC", "PRESS"]);
  });

  it("rankDefects bỏ lỗi 0 và xếp nhiều nhất trước", () => {
    const ranked = rankDefects({ dent: 2, scratch: 5, burr: 0 });
    expect(ranked.map((d) => d.key)).toEqual(["scratch", "dent"]);
    expect(rankDefects({ dent: 2, scratch: 5 }, 1)).toHaveLength(1);
  });
});
