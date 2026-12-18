import { describe, expect, it } from "vitest";
import {
  R9J_BOARD_SPECS,
  R9J_MANUAL_ENTRY_CONFIG,
  R9J_PROCESSES,
  filterSpecsBySummaryViewGroup,
  resolveManualEntryConfig,
} from "./s90dManualEntryReportConfig";
import {
  createEmptyProcessDayEntry,
  resolveProcessBoards,
  updateProcessMonthShiftField,
} from "./s90dManualEntries";
import {
  buildDailySummaryFromManual,
  buildGrandTotalSummaryFromManual,
} from "./buildS90dFromManual";
import { buildExportSummarySections } from "../../productionSummarySections";
import { buildS90dSummarySheetModel } from "./s90dSummaryExcel";

const DATE = "2026-07-01";

/** Store theo tháng của từng công đoạn: { [dateKey]: { boards } } → ghép thành dayEntry. */
function buildDayEntry(config, qtyByProcess) {
  const dayEntry = {};
  for (const process of config.processes) {
    let byDate = { [DATE]: createEmptyProcessDayEntry(process, config) };
    const qty = qtyByProcess[process];
    if (qty) {
      byDate = updateProcessMonthShiftField(byDate, DATE, process, qty.boardId, "08~10", "okQty", qty.okQty, config);
      byDate = updateProcessMonthShiftField(byDate, DATE, process, qty.boardId, "08~10", "scratch", qty.ngQty, config);
    }
    dayEntry[process] = byDate[DATE];
  }
  return dayEntry;
}

describe("R9J report config", () => {
  it("follows HAIRLINE → PRESS → CNC → ANODIZING → ASSEMBLY", () => {
    expect(R9J_MANUAL_ENTRY_CONFIG.processes).toEqual([
      "HAIRLINE",
      "PRESS",
      "CNC",
      "ANODIZING",
      "ASSEMBLY",
    ]);
    expect(resolveManualEntryConfig("R9J")).toBe(R9J_MANUAL_ENTRY_CONFIG);
  });

  it("has TOP + BOTTOM boards for 65/75/85/98 on every process", () => {
    const config = R9J_MANUAL_ENTRY_CONFIG;
    for (const process of R9J_PROCESSES) {
      const entry = createEmptyProcessDayEntry(process, config);
      const boards = resolveProcessBoards(entry, process, config);
      expect(boards.map((board) => board.id)).toEqual([
        "r9j65-codetop",
        "r9j65-codebottom",
        "r9j75-codetop",
        "r9j75-codebottom",
        "r9j85-codetop",
        "r9j85-codebottom",
        "r9j98-codetop",
        "r9j98-codebottom",
      ]);
      expect(boards.map((board) => board.codeSlot)).toEqual([
        "TOP", "BOTTOM", "TOP", "BOTTOM", "TOP", "BOTTOM", "TOP", "BOTTOM",
      ]);
    }
  });

  it("moves legacy untyped boards into the TOP board of each product", () => {
    const config = R9J_MANUAL_ENTRY_CONFIG;
    const legacy = {
      boards: ["r9j65", "r9j75", "r9j85"].map((id, index) => ({
        id,
        label: id.toUpperCase(),
        productCode: id.toUpperCase(),
        shifts: { "08~10": { okQty: 10 * (index + 1), ngQty: 0, defects: {} } },
      })),
    };
    const boards = resolveProcessBoards(legacy, "CNC", config);
    const okOf = (id) => boards.find((b) => b.id === id)?.shifts["08~10"].okQty;
    expect(okOf("r9j65-codetop")).toBe(10);
    expect(okOf("r9j75-codetop")).toBe(20);
    expect(okOf("r9j85-codetop")).toBe(30);
    expect(okOf("r9j65-codebottom")).toBe(0);
    expect(okOf("r9j98-codetop")).toBe(0);
  });

  it("filters board specs by view group", () => {
    expect(filterSpecsBySummaryViewGroup(R9J_BOARD_SPECS, "65").map((s) => s.id)).toEqual(["r9j65"]);
    expect(filterSpecsBySummaryViewGroup(R9J_BOARD_SPECS, "75").map((s) => s.id)).toEqual(["r9j75"]);
    expect(filterSpecsBySummaryViewGroup(R9J_BOARD_SPECS, "85").map((s) => s.id)).toEqual(["r9j85"]);
    expect(filterSpecsBySummaryViewGroup(R9J_BOARD_SPECS, "98").map((s) => s.id)).toEqual(["r9j98"]);
  });

  it("keeps the other boards when editing one", () => {
    const config = R9J_MANUAL_ENTRY_CONFIG;
    const next = updateProcessMonthShiftField(
      { [DATE]: createEmptyProcessDayEntry("CNC", config) },
      DATE,
      "CNC",
      "r9j75-codetop",
      "08~10",
      "okQty",
      42,
      config,
    );
    const boards = resolveProcessBoards(next[DATE], "CNC", config);
    expect(boards).toHaveLength(8);
    expect(boards.find((b) => b.id === "r9j75-codetop")?.shifts["08~10"].okQty).toBe(42);
    expect(boards.find((b) => b.id === "r9j75-codebottom")?.shifts["08~10"].okQty).toBe(0);
    expect(boards.find((b) => b.id === "r9j65-codetop")?.shifts["08~10"].okQty).toBe(0);
    expect(boards.find((b) => b.id === "r9j98-codetop")?.shifts["08~10"].okQty).toBe(0);
  });
});

describe("R9J yield chain", () => {
  it("starts the yield chain at HAIRLINE instead of PRESS", () => {
    const config = R9J_MANUAL_ENTRY_CONFIG;
    const dayEntry = buildDayEntry(config, {
      HAIRLINE: { boardId: "r9j65-codetop", okQty: 90, ngQty: 10 },
      PRESS: { boardId: "r9j65-codetop", okQty: 80, ngQty: 20 },
      CNC: { boardId: "r9j65-codetop", okQty: 95, ngQty: 5 },
      ANODIZING: { boardId: "r9j65-codetop", okQty: 98, ngQty: 2 },
      ASSEMBLY: { boardId: "r9j65-codetop", okQty: 99, ngQty: 1 },
    });

    const daily = buildDailySummaryFromManual({
      dayEntry,
      dateKey: DATE,
      manualEntryConfig: config,
    });
    const rowOf = (process) => daily.processRows.find((row) => row.process === process);

    expect(daily.processRows.map((row) => row.process)).toEqual(R9J_PROCESSES);
    expect(rowOf("HAIRLINE")?.yieldPct).toBe(90);
    expect(rowOf("HAIRLINE")?.cumulativeYieldPct).toBe(90);
    // PRESS nối chuỗi sau HAIRLINE: hiển thị = 80 / 90 * 100, đạt thẳng = 88.9 × 90%.
    expect(rowOf("PRESS")?.stepYieldPct).toBe(80);
    expect(rowOf("PRESS")?.yieldPct).toBeCloseTo(88.9, 1);
    expect(rowOf("PRESS")?.cumulativeYieldPct).toBeCloseTo(80, 0);
    // CNC: 95 / 88.9 * 100 > 100 → giới hạn 100.
    expect(rowOf("CNC")?.yieldPct).toBe(100);
    for (const process of R9J_PROCESSES) {
      expect(rowOf(process)?.cumulativeYieldPct).not.toBeNull();
    }
  });
});

describe("R9J TOP / BOTTOM", () => {
  it("chains TOP and BOTTOM yields separately within one product", () => {
    const config = R9J_MANUAL_ENTRY_CONFIG;
    const dayEntry = {};
    const qty = {
      HAIRLINE: { top: [100, 0], bottom: [80, 20] },
      PRESS: { top: [90, 10], bottom: [30, 20] },
    };
    for (const process of config.processes) {
      let byDate = { [DATE]: createEmptyProcessDayEntry(process, config) };
      const q = qty[process];
      if (q) {
        for (const [slot, [ok, ng]] of Object.entries(q)) {
          const boardId = `r9j65-code${slot}`;
          byDate = updateProcessMonthShiftField(byDate, DATE, process, boardId, "08~10", "okQty", ok, config);
          byDate = updateProcessMonthShiftField(byDate, DATE, process, boardId, "08~10", "scratch", ng, config);
        }
      }
      dayEntry[process] = byDate[DATE];
    }
    const daily = buildDailySummaryFromManual({ dayEntry, dateKey: DATE, manualEntryConfig: config });
    const rowsOf = (process) =>
      daily.processDetails.find((d) => d.process === process)?.boardRows ?? [];
    const rowOf = (process, slot) =>
      rowsOf(process).find((r) => r.productCode === "R9J65" && r.codeSlot === slot);

    expect(rowOf("HAIRLINE", "TOP")?.yieldPct).toBe(100);
    expect(rowOf("HAIRLINE", "BOTTOM")?.yieldPct).toBe(80);
    // Mỗi Type nối chuỗi với chính Type đó ở công đoạn trước:
    // TOP: 90 / 100 × 100 = 90; BOTTOM: 60 / 80 × 100 = 75 (nếu lẫn với TOP sẽ ra 60).
    expect(rowOf("PRESS", "TOP")?.yieldPct).toBeCloseTo(90, 1);
    expect(rowOf("PRESS", "BOTTOM")?.stepYieldPct).toBeCloseTo(60, 1);
    expect(rowOf("PRESS", "BOTTOM")?.yieldPct).toBeCloseTo(75, 1);
  });
});

describe("R9J summary Excel (tab Tổng / Theo ngày)", () => {
  it("gộp TOP + BOTTOM theo từng loại, mỗi loại một sheet (có R9J98)", () => {
    const config = R9J_MANUAL_ENTRY_CONFIG;
    const qty = {
      HAIRLINE: { "r9j65-codetop": [100, 0], "r9j65-codebottom": [80, 20], "r9j98-codetop": [40, 10] },
    };
    const dayEntry = {};
    for (const process of config.processes) {
      let byDate = { [DATE]: createEmptyProcessDayEntry(process, config) };
      for (const [id, [ok, ng]] of Object.entries(qty[process] ?? {})) {
        byDate = updateProcessMonthShiftField(byDate, DATE, process, id, "08~10", "okQty", ok, config);
        byDate = updateProcessMonthShiftField(byDate, DATE, process, id, "08~10", "scratch", ng, config);
      }
      dayEntry[process] = byDate[DATE];
    }
    const daily = buildDailySummaryFromManual({ dayEntry, dateKey: DATE, manualEntryConfig: config });
    const grand = buildGrandTotalSummaryFromManual([daily], config);

    for (const dateKeys of [null, [DATE]]) {
      const sections = buildExportSummarySections({
        monthDailySummaries: [daily],
        grandTotalSummary: grand,
        manualEntryConfig: config,
        dateKeys,
      });
      const models = Object.fromEntries(
        sections.map((section) => [
          section.productCode,
          buildS90dSummarySheetModel({ section, processes: config.processes, includeDays: true }),
        ]),
      );
      expect(Object.keys(models)).toEqual(["R9J65", "R9J75", "R9J85", "R9J98"]);
      const rows65 = models.R9J65.days[0].rows;
      // Không có dòng con theo Type — chỉ công đoạn + TOTAL + %.
      expect(rows65.some((row) => row.type === "board")).toBe(false);
      const hairline65 = rows65.find((row) => row.values.process === "HAIRLINE");
      expect(hairline65.values.totalQty).toBe(200);
      expect(hairline65.values.okQty).toBe(180);
      expect(models.R9J98.days[0].rows.find((row) => row.values.process === "HAIRLINE").values.totalQty).toBe(50);
    }
  });
});

describe("R9J tỷ lệ đạt thẳng — tab Tổng", () => {
  it("nhân chuỗi HAIRLINE → PRESS → CNC → ANODIZING → ASSEMBLY, không bỏ trống CNC", () => {
    const config = R9J_MANUAL_ENTRY_CONFIG;
    const dayEntry = buildDayEntry(config, {
      HAIRLINE: { boardId: "r9j65-codetop", okQty: 90, ngQty: 10 },
      PRESS: { boardId: "r9j65-codetop", okQty: 80, ngQty: 20 },
      CNC: { boardId: "r9j65-codetop", okQty: 95, ngQty: 5 },
      ANODIZING: { boardId: "r9j65-codetop", okQty: 98, ngQty: 2 },
      ASSEMBLY: { boardId: "r9j65-codetop", okQty: 99, ngQty: 1 },
    });
    const daily = buildDailySummaryFromManual({
      dayEntry,
      dateKey: DATE,
      manualEntryConfig: config,
    });
    const grand = buildGrandTotalSummaryFromManual([daily], "R9J65", config);
    const rowOf = (process) => grand.processRows.find((row) => row.process === process);

    let previousStraight = null;
    for (const process of R9J_PROCESSES) {
      const row = rowOf(process);
      expect(row?.cumulativeYieldPct, process).not.toBeNull();
      const expected =
        previousStraight == null
          ? row.yieldPct
          : Math.round(row.yieldPct * previousStraight) / 100;
      expect(row.cumulativeYieldPct, process).toBeCloseTo(expected, 0);
      previousStraight = row.cumulativeYieldPct;
    }
    // CNC = tỷ lệ đạt CNC × tỷ lệ đạt thẳng PRESS.
    expect(rowOf("CNC").cumulativeYieldPct).toBeCloseTo(
      (rowOf("CNC").yieldPct * rowOf("PRESS").cumulativeYieldPct) / 100,
      0,
    );
  });
});
