import { describe, expect, it } from "vitest";
import {
  buildS90dExcelHeaders,
  mergeImportedRowsIntoStore,
  normalizeExcelShiftSlot,
  parseS90dManualExcelRows,
} from "./s90dManualExcel";

describe("s90dManualExcel", () => {
  it("builds headers with defect columns", () => {
    const headers = buildS90dExcelHeaders();
    expect(headers.slice(0, 6)).toEqual([
      "Ngày",
      "Công đoạn",
      "Bảng",
      "Ca",
      "Mã hàng",
      "SL đạt",
    ]);
    expect(headers).toContain("Trầy, xước");
    expect(headers).toContain("Lỗi loang màu");
    expect(headers).toContain("Lỗi GAP");
    expect(headers).toContain("Lỗi sai màu");
    expect(headers).toContain("Lỗi tróc sơn");
    expect(headers).not.toContain("Lỗi nhuộm");
    expect(headers.indexOf("Lỗi tróc sơn")).toBe(
      headers.indexOf("Lỗi sai màu") + 1,
    );
  });

  it("parses spreadsheet rows with board index", () => {
    const rows = parseS90dManualExcelRows(
      [
        buildS90dExcelHeaders(),
        ["2026-07-01", "PRESS", 2, "08-10", "S90D", 12, 1, 0, 0, 0],
      ],
      {},
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      dateKey: "2026-07-01",
      process: "PRESS",
      boardIndex: 2,
      shiftSlot: "08~10",
      okQty: 12,
      defects: { rawMaterial: 1 },
    });
  });

  it("normalizes legacy shift labels", () => {
    expect(normalizeExcelShiftSlot("20-24")).toBe("20~22");
    expect(normalizeExcelShiftSlot("22-24")).toBe("22~24");
  });

  it("merges parsed rows into manual store boards", () => {
    const store = mergeImportedRowsIntoStore({}, [
      {
        dateKey: "2026-07-01",
        process: "PRESS",
        boardIndex: 1,
        shiftSlot: "08~10",
        productCode: "S90D-A",
        okQty: 20,
        defects: { scratch: 2, dent: 0 },
      },
    ]);

    expect(store["2026-07-01"].PRESS.boards[0].productCode).toBe("S90D");
    expect(store["2026-07-01"].PRESS.boards[0].codeSlot).toBe("D");
    expect(store["2026-07-01"].PRESS.boards[0].shifts["08~10"].okQty).toBe(20);
    expect(store["2026-07-01"].PRESS.boards[0].shifts["08~10"].defects.scratch).toBe(2);
    expect(store["2026-07-01"].PRESS.boards[0].shifts["08~10"].ngQty).toBe(2);
  });

  it("creates second board when importing board index 2", () => {
    const store = mergeImportedRowsIntoStore({}, [
      {
        dateKey: "2026-07-01",
        process: "PRESS",
        boardIndex: 2,
        shiftSlot: "08~10",
        productCode: "S90D-B",
        okQty: 7,
        defects: {},
      },
    ]);

    expect(store["2026-07-01"].PRESS.boards).toHaveLength(4);
    expect(store["2026-07-01"].PRESS.boards[1].productCode).toBe("S90D");
    expect(store["2026-07-01"].PRESS.boards[1].codeSlot).toBe("E");
    expect(store["2026-07-01"].PRESS.boards[1].shifts["08~10"].okQty).toBe(7);
  });

  it("maps legacy Lỗi nhuộm into Lỗi loang màu", () => {
    const headers = [
      "Ngày",
      "Công đoạn",
      "Bảng",
      "Ca",
      "Mã hàng",
      "SL đạt",
      "Lỗi nhuộm",
      "Lỗi loang màu",
    ];
    const rows = parseS90dManualExcelRows(
      [headers, ["2026-07-01", "PRESS", 1, "08-10", "S90D", 10, 3, 2]],
      {},
    );

    expect(rows[0].defects.stain).toBe(5);
    expect(rows[0].defects.tape).toBeUndefined();
  });
});

describe("R9J entry export (TOP / BOTTOM tách riêng)", () => {
  it("exports one row per Type board with a Type column, and re-imports into the same boards", async () => {
    const { R9J_MANUAL_ENTRY_CONFIG: config } = await import("./s90dManualEntryReportConfig");
    const {
      createEmptyProcessDayEntry,
      updateProcessMonthShiftField,
      resolveProcessBoards,
    } = await import("./s90dManualEntries");
    const { buildS90dExcelRowsFromStore, mergeImportedRowsIntoStore } = await import(
      "./s90dManualExcel"
    );
    const DATE = "2026-07-01";
    let byDate = { [DATE]: createEmptyProcessDayEntry("CNC", config) };
    byDate = updateProcessMonthShiftField(byDate, DATE, "CNC", "r9j65-codetop", "08~10", "okQty", 70, config);
    byDate = updateProcessMonthShiftField(byDate, DATE, "CNC", "r9j65-codebottom", "08~10", "okQty", 30, config);
    byDate = updateProcessMonthShiftField(byDate, DATE, "CNC", "r9j98-codebottom", "08~10", "scratch", 4, config);
    const store = { [DATE]: { CNC: byDate[DATE] } };

    const headers = buildS90dExcelHeaders(config);
    expect(headers.slice(0, 7)).toEqual(["Ngày", "Công đoạn", "Bảng", "Ca", "Mã hàng", "Type", "SL đạt"]);
    // Không truyền config → vẫn là mẫu cũ (không cột Type).
    expect(buildS90dExcelHeaders()).not.toContain("Type");

    const rows = buildS90dExcelRowsFromStore(store, [DATE], { processFilter: "CNC", config });
    const shift0810 = rows.filter((row) => row[3] === "08-10");
    expect(shift0810.map((row) => `${row[4]}|${row[5]}`)).toEqual([
      "R9J65|TOP", "R9J65|BOTTOM", "R9J75|TOP", "R9J75|BOTTOM",
      "R9J85|TOP", "R9J85|BOTTOM", "R9J98|TOP", "R9J98|BOTTOM",
    ]);
    expect(shift0810[0][6]).toBe(70);
    expect(shift0810[1][6]).toBe(30);

    const parsed = parseS90dManualExcelRows([headers, ...rows], null, {
      processes: config.processes,
    });
    expect(parsed.every((row) => row.process === "CNC")).toBe(true);
    const merged = mergeImportedRowsIntoStore({}, parsed, config);
    const boards = resolveProcessBoards(merged[DATE].CNC, "CNC", config);
    const ok = (id) => boards.find((b) => b.id === id)?.shifts["08~10"].okQty;
    expect(ok("r9j65-codetop")).toBe(70);
    expect(ok("r9j65-codebottom")).toBe(30);
    expect(
      boards.find((b) => b.id === "r9j98-codebottom")?.shifts["08~10"].defects.scratch,
    ).toBe(4);
  });
});

describe("Mẫu Excel nhập liệu theo từng báo cáo", () => {
  it("R9J có cột Type; S90D và S95H giữ mẫu riêng, xuất đúng công đoạn của mình", async () => {
    const {
      R9J_MANUAL_ENTRY_CONFIG,
      S90D_MANUAL_ENTRY_CONFIG,
      S95H_MANUAL_ENTRY_CONFIG,
    } = await import("./s90dManualEntryReportConfig");
    const { buildS90dExcelRowsFromStore } = await import("./s90dManualExcel");
    const { manualEntryConfigFromReportConfig } = await import("./s90dManualEntryReportConfig");
    const {
      R9J_PRODUCTION_REPORT_CONFIG,
      S90D_PRODUCTION_REPORT_CONFIG,
      S95H_PRODUCTION_REPORT_CONFIG,
    } = await import("../../productionReport/productionReportConfigs");

    const base = ["Ngày", "Công đoạn", "Bảng", "Ca", "Mã hàng", "SL đạt"];
    expect(buildS90dExcelHeaders(S90D_MANUAL_ENTRY_CONFIG)).toEqual(buildS90dExcelHeaders());
    expect(buildS90dExcelHeaders(S95H_MANUAL_ENTRY_CONFIG)).toEqual(buildS90dExcelHeaders());
    expect(buildS90dExcelHeaders().slice(0, 6)).toEqual(base);
    expect(buildS90dExcelHeaders(R9J_MANUAL_ENTRY_CONFIG).slice(0, 7)).toEqual([
      ...base.slice(0, 5), "Type", "SL đạt",
    ]);

    // Cấu hình trang (hook dùng) cho kết quả y như cấu hình mã hàng.
    for (const [report, entry] of [
      [R9J_PRODUCTION_REPORT_CONFIG, R9J_MANUAL_ENTRY_CONFIG],
      [S90D_PRODUCTION_REPORT_CONFIG, S90D_MANUAL_ENTRY_CONFIG],
      [S95H_PRODUCTION_REPORT_CONFIG, S95H_MANUAL_ENTRY_CONFIG],
    ]) {
      expect(buildS90dExcelHeaders(manualEntryConfigFromReportConfig(report))).toEqual(
        buildS90dExcelHeaders(entry),
      );
    }

    const processesOf = (config) => [
      ...new Set(buildS90dExcelRowsFromStore({}, ["2026-07-01"], { config }).map((row) => row[1])),
    ];
    expect(processesOf(S90D_MANUAL_ENTRY_CONFIG)).toEqual([...S90D_MANUAL_ENTRY_CONFIG.processes]);
    expect(processesOf(S95H_MANUAL_ENTRY_CONFIG)).toEqual([...S95H_MANUAL_ENTRY_CONFIG.processes]);
    expect(processesOf(R9J_MANUAL_ENTRY_CONFIG)).toEqual([...R9J_MANUAL_ENTRY_CONFIG.processes]);
  });
});
