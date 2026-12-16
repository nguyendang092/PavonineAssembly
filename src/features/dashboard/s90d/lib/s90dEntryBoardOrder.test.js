import { describe, expect, it } from "vitest";
import { S90D_MANUAL_ENTRY_CONFIG, R9J_MANUAL_ENTRY_CONFIG } from "./s90dManualEntryReportConfig";
import { createEmptyProcessDayEntry } from "./s90dManualEntries";
import { orderBoardsByCodeSlot } from "./s90dEntryBoardSpecs";
import { S90D_PRODUCTION_REPORT_CONFIG } from "../../productionReport/productionReportConfigs";

const ORDER = S90D_PRODUCTION_REPORT_CONFIG.entryCodeSlotDisplayOrder;

describe("orderBoardsByCodeSlot (S90D: Type E trên Type D)", () => {
  it.each(S90D_MANUAL_ENTRY_CONFIG.processes)("đưa E lên trên D trong từng nhóm — %s", (process) => {
    const boards = createEmptyProcessDayEntry(process, S90D_MANUAL_ENTRY_CONFIG).boards;
    const ordered = orderBoardsByCodeSlot(boards, ORDER);
    expect(ordered).toHaveLength(boards.length);
    expect(new Set(ordered.map((b) => b.id))).toEqual(new Set(boards.map((b) => b.id)));
    // Mỗi cặp liên tiếp cùng nhóm: E rồi D; không còn D nào đứng ngay trước E của cùng nhóm.
    const strip = (b) => b.id.replace(/-code-?[a-z0-9]+$/i, "");
    for (let i = 0; i + 1 < ordered.length; i += 1) {
      if (strip(ordered[i]) === strip(ordered[i + 1])) {
        expect([ordered[i].codeSlot, ordered[i + 1].codeSlot]).toEqual(["E", "D"]);
      }
    }
    expect(ordered[0].codeSlot).toBe("E");
  });

  it("không đổi gì khi không cấu hình thứ tự (R9J giữ TOP rồi BOTTOM)", () => {
    const boards = createEmptyProcessDayEntry("CNC", R9J_MANUAL_ENTRY_CONFIG).boards;
    expect(orderBoardsByCodeSlot(boards, null)).toBe(boards);
  });
});

describe("Excel nhập liệu S90D: Type E trước Type D", () => {
  it("xuất dòng E trước D nhưng cột Bảng giữ số lưu, nhập lại vẫn đúng bảng", async () => {
    const {
      buildS90dExcelHeaders,
      buildS90dExcelRowsFromStore,
      mergeImportedRowsIntoStore,
      parseS90dManualExcelRows,
    } = await import("./s90dManualExcel");
    const { updateProcessMonthShiftField, resolveProcessBoards } = await import("./s90dManualEntries");
    const config = S90D_MANUAL_ENTRY_CONFIG;
    const DATE = "2026-07-01";
    const boards = createEmptyProcessDayEntry("PRESS", config).boards;
    const dBoard = boards.find((b) => b.codeSlot === "D");
    const eBoard = boards.find((b) => b.codeSlot === "E" && b.viewGroup === dBoard.viewGroup);
    let byDate = { [DATE]: createEmptyProcessDayEntry("PRESS", config) };
    byDate = updateProcessMonthShiftField(byDate, DATE, "PRESS", dBoard.id, "08~10", "okQty", 11, config);
    byDate = updateProcessMonthShiftField(byDate, DATE, "PRESS", eBoard.id, "08~10", "okQty", 22, config);
    const store = { [DATE]: { PRESS: byDate[DATE] } };

    const opts = { processFilter: "PRESS", config };
    const plain = buildS90dExcelRowsFromStore(store, [DATE], opts);
    const ordered = buildS90dExcelRowsFromStore(store, [DATE], { ...opts, codeSlotDisplayOrder: ORDER });
    const okOf08 = (rows) => rows.filter((r) => r[3] === "08-10" && r[5] > 0).map((r) => [r[2], r[5]]);
    const dIdx = boards.indexOf(dBoard) + 1;
    const eIdx = boards.indexOf(eBoard) + 1;
    expect(okOf08(plain)).toEqual([[dIdx, 11], [eIdx, 22]]);
    expect(okOf08(ordered)).toEqual([[eIdx, 22], [dIdx, 11]]);

    const parsed = parseS90dManualExcelRows([buildS90dExcelHeaders(config), ...ordered], null, {
      processes: config.processes,
    });
    const merged = mergeImportedRowsIntoStore({}, parsed, config);
    const after = resolveProcessBoards(merged[DATE].PRESS, "PRESS", config);
    expect(after.find((b) => b.id === dBoard.id).shifts["08~10"].okQty).toBe(11);
    expect(after.find((b) => b.id === eBoard.id).shifts["08~10"].okQty).toBe(22);
  });
});
