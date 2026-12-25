import { describe, expect, it } from "vitest";
import {
  HOME_SUMMARY_VERSION,
  buildHomeSummaryNode,
  compactDailySummary,
  expandHomeSummaryDays,
  homeSummaryRoot,
  isHomeSummaryFresh,
} from "./homeSummary";

const daily = {
  dateKey: "2026-12-01",
  processRows: [
    {
      process: "CNC",
      totalQty: 120,
      okQty: 110,
      ngQty: 10,
      defects: { scratch: 7, dent: 0, burr: 3 },
      extra: "ignored",
    },
    { process: "PRESS", totalQty: 0, okQty: 0, ngQty: 0, defects: {} },
  ],
};

describe("homeSummaryRoot", () => {
  it("places the summary beside manualEntries", () => {
    expect(homeSummaryRoot("s90d/manualEntries")).toBe("s90d/homeSummary");
    expect(homeSummaryRoot("a/b/manualEntries/")).toBe("a/b/homeSummary");
    expect(homeSummaryRoot("flat")).toBe("flat_homeSummary");
  });
});

describe("compact / expand", () => {
  it("keeps only the fields the home page reads, dropping zero defects", () => {
    expect(compactDailySummary(daily)).toEqual([
      ["CNC", 120, 110, 10, { scratch: 7, burr: 3 }],
      ["PRESS", 0, 0, 0, {}],
    ]);
  });

  it("round-trips through Firebase-like storage (empty objects dropped)", () => {
    const node = buildHomeSummaryNode([daily], "24:abc");
    const stored = JSON.parse(JSON.stringify(node));
    delete stored.days["2026-12-01"][1][4]; // Firebase bỏ object rỗng
    const [day] = expandHomeSummaryDays(stored.days);
    expect(day.dateKey).toBe("2026-12-01");
    expect(day.processRows[0]).toMatchObject({
      process: "CNC",
      totalQty: 120,
      okQty: 110,
      ngQty: 10,
    });
    expect(day.processRows[0].defects.scratch).toBe(7);
    expect(day.processRows[0].defects.burr).toBe(3);
    expect(day.processRows[1]).toMatchObject({ process: "PRESS", ngQty: 0 });
  });

  it("accepts object-shaped arrays and skips non-date keys", () => {
    const days = {
      "2026-12-02": { 0: { 0: "MC", 1: 5, 2: 4, 3: 1, 4: { dent: 1 } } },
      note: [],
    };
    const out = expandHomeSummaryDays(days);
    expect(out).toHaveLength(1);
    expect(out[0].processRows[0]).toMatchObject({
      process: "MC",
      totalQty: 5,
      ngQty: 1,
    });
  });
});

describe("isHomeSummaryFresh", () => {
  const node = buildHomeSummaryNode([daily], "24:abc");

  it("needs matching version and month checksum", () => {
    expect(node.v).toBe(HOME_SUMMARY_VERSION);
    expect(isHomeSummaryFresh(node, "24:abc")).toBe(true);
    expect(isHomeSummaryFresh(node, "25:xyz")).toBe(false);
    expect(isHomeSummaryFresh(node, undefined)).toBe(false);
    expect(isHomeSummaryFresh({ ...node, v: 0 }, "24:abc")).toBe(false);
    expect(isHomeSummaryFresh(null, "24:abc")).toBe(false);
  });
});
