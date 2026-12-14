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
import { buildDailySummaryFromManual } from "./buildS90dFromManual";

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

  it("has 3 boards (65/75/85) on every process", () => {
    const config = R9J_MANUAL_ENTRY_CONFIG;
    for (const process of R9J_PROCESSES) {
      const entry = createEmptyProcessDayEntry(process, config);
      const boards = resolveProcessBoards(entry, process, config);
      expect(boards.map((board) => board.id)).toEqual(["r9j65", "r9j75", "r9j85"]);
    }
  });

  it("filters board specs by view group", () => {
    expect(filterSpecsBySummaryViewGroup(R9J_BOARD_SPECS, "65").map((s) => s.id)).toEqual(["r9j65"]);
    expect(filterSpecsBySummaryViewGroup(R9J_BOARD_SPECS, "75").map((s) => s.id)).toEqual(["r9j75"]);
    expect(filterSpecsBySummaryViewGroup(R9J_BOARD_SPECS, "85").map((s) => s.id)).toEqual(["r9j85"]);
  });

  it("keeps the other boards when editing one", () => {
    const config = R9J_MANUAL_ENTRY_CONFIG;
    const next = updateProcessMonthShiftField(
      { [DATE]: createEmptyProcessDayEntry("CNC", config) },
      DATE,
      "CNC",
      "r9j75",
      "08~10",
      "okQty",
      42,
      config,
    );
    const boards = resolveProcessBoards(next[DATE], "CNC", config);
    expect(boards).toHaveLength(3);
    expect(boards.find((b) => b.id === "r9j75")?.shifts["08~10"].okQty).toBe(42);
    expect(boards.find((b) => b.id === "r9j65")?.shifts["08~10"].okQty).toBe(0);
    expect(boards.find((b) => b.id === "r9j85")?.shifts["08~10"].okQty).toBe(0);
  });
});

describe("R9J yield chain", () => {
  it("starts the yield chain at HAIRLINE instead of PRESS", () => {
    const config = R9J_MANUAL_ENTRY_CONFIG;
    const dayEntry = buildDayEntry(config, {
      HAIRLINE: { boardId: "r9j65", okQty: 90, ngQty: 10 },
      PRESS: { boardId: "r9j65", okQty: 80, ngQty: 20 },
      CNC: { boardId: "r9j65", okQty: 95, ngQty: 5 },
      ANODIZING: { boardId: "r9j65", okQty: 98, ngQty: 2 },
      ASSEMBLY: { boardId: "r9j65", okQty: 99, ngQty: 1 },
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
