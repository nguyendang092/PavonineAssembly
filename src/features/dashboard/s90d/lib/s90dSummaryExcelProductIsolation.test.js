/**
 * Bảo đảm xuất Excel KHÔNG lẫn số liệu giữa các mã hàng:
 * mỗi board của mỗi mã được nhập một con số riêng, rồi đối chiếu từng sheet với
 * tổng đúng các board thuộc mã đó (cả chế độ bảng Tổng lẫn chế độ theo ngày).
 */
import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { buildMonthDailySummariesFromManual } from "./buildS90dFromManual";
import {
  S90D_MANUAL_ENTRY_CONFIG,
  S95H_MANUAL_ENTRY_CONFIG,
} from "./s90dManualEntryReportConfig";
import {
  createEmptyProcessDayEntry,
  mergeProcessMonthIntoStore,
  updateProcessMonthShiftField,
} from "./s90dManualEntries";
import { buildS90dSummaryWorkbook } from "./s90dSummaryExcel";
import { buildExportSummarySections } from "../../productionReport/productionSummarySections";

const DAY = "2026-12-01";

/** Mỗi board một số duy nhất → tổng của sheet sai là lộ ngay. */
function buildStore(config) {
  let store = {};
  let n = 1;
  const okByBoard = {};
  config.processes.forEach((process) => {
    let local = {};
    createEmptyProcessDayEntry(process, config).boards.forEach((board) => {
      const okQty = 1000 * n;
      n += 1;
      okByBoard[`${process}:${board.id}`] = okQty;
      local = updateProcessMonthShiftField(
        local, DAY, process, board.id, "08~10", "okQty", okQty, config,
      );
    });
    store = mergeProcessMonthIntoStore(
      store, Object.keys(local), process, local, config,
    );
  });
  return { store, okByBoard };
}

function sumOk(okByBoard, process, predicate) {
  return Object.entries(okByBoard)
    .filter(([key]) => key.startsWith(`${process}:`))
    .filter(([key]) => predicate(key.slice(process.length + 1)))
    .reduce((acc, [, ok]) => acc + ok, 0);
}

async function exportSheets(config, { includeDays, dateKeys = null, showTargetCols }) {
  const { store, okByBoard } = buildStore(config);
  const monthDailySummaries = buildMonthDailySummariesFromManual({
    store,
    dateKeys: [DAY],
    manualEntryConfig: config,
  });
  const workbook = await buildS90dSummaryWorkbook({
    sections: buildExportSummarySections({
      monthDailySummaries,
      manualEntryConfig: config,
      dateKeys,
    }),
    processes: config.processes,
    monthDisplayLabel: "12/2026",
    includeDays,
    showTargetCols,
  });
  const loaded = new ExcelJS.Workbook();
  await loaded.xlsx.load(await workbook.xlsx.writeBuffer());
  return { loaded, okByBoard };
}

/** Các dòng công đoạn (Công đoạn ≠ TOTAL, có SL đạt) của một sheet: [{code, process, ok}] */
function processRows(ws, okCol) {
  const out = [];
  ws.eachRow((row, index) => {
    if (index < 7) return;
    const process = row.getCell(3).value;
    const ok = row.getCell(okCol).value;
    if (!process || process === "TOTAL" || typeof ok !== "number") return;
    out.push({ code: String(row.getCell(2).value), process, ok });
  });
  return out;
}

const MODES = [
  { name: "bảng Tổng", opts: { includeDays: false } },
  { name: "theo ngày", opts: { includeDays: true, dateKeys: [DAY] } },
];

describe.each(MODES)("không lẫn mã hàng — $name", ({ opts }) => {
  it("S90D: sheet S90D65 chỉ gồm board loại 65, sheet S90D55 chỉ gồm board loại 55", async () => {
    const { loaded, okByBoard } = await exportSheets(S90D_MANUAL_ENTRY_CONFIG, opts);
    expect(loaded.worksheets.map((w) => w.name)).toEqual(["S90D65", "S90D55"]);

    const is55 = (boardId) => boardId.includes("-55-");
    const expectations = { S90D65: (id) => !is55(id), S90D55: is55 };

    Object.entries(expectations).forEach(([sheetName, belongs]) => {
      const rows = processRows(loaded.getWorksheet(sheetName), 6);
      expect(rows.length).toBeGreaterThan(0);
      rows.forEach(({ code, process, ok }) => {
        // cột Mã hàng luôn là mã của sheet
        expect(code.toUpperCase()).toBe(sheetName);
        // số liệu = tổng ĐÚNG các board thuộc mã đó
        expect(ok).toBe(sumOk(okByBoard, process, belongs));
      });
    });
  });

  it("S95H: 4 sheet Deco/Chassis × 65/55 mỗi sheet đúng một board mỗi công đoạn", async () => {
    const { loaded, okByBoard } = await exportSheets(S95H_MANUAL_ENTRY_CONFIG, {
      ...opts,
      showTargetCols: true,
    });
    const sheetToBoard = {
      "S95H65 Deco": "s95h65-deco",
      "S95H65 Chassis": "s95h65-chassis",
      "S95H55 Deco": "s95h55-deco",
      "S95H55 Chassis": "s95h55-chassis",
    };
    expect(loaded.worksheets.map((w) => w.name).sort()).toEqual(
      Object.keys(sheetToBoard).sort(),
    );

    Object.entries(sheetToBoard).forEach(([sheetName, boardId]) => {
      // S95H có thêm cột Mục tiêu → SL đạt ở cột 7 khi includeDays, cột 6 khi chỉ bảng Tổng
      const okCol = opts.includeDays ? 7 : 6;
      const rows = processRows(loaded.getWorksheet(sheetName), okCol);
      // chế độ theo ngày: khối ngày + khối tổng → mỗi công đoạn xuất hiện 2 lần
      expect(rows.length).toBe(
        S95H_MANUAL_ENTRY_CONFIG.processes.length * (opts.includeDays ? 2 : 1),
      );
      rows.forEach(({ code, process, ok }) => {
        expect(code.toUpperCase()).toBe(sheetName.toUpperCase());
        expect(ok).toBe(okByBoard[`${process}:${boardId}`]);
      });
    });
  });
});
