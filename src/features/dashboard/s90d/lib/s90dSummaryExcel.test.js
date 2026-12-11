import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { buildMonthDailySummariesFromManual } from "./buildS90dFromManual";
import {
  S90D_MANUAL_ENTRY_CONFIG,
  S95H_MANUAL_ENTRY_CONFIG,
} from "./s90dManualEntryReportConfig";
import {
  mergeProcessMonthIntoStore,
  updateProcessMonthShiftField,
} from "./s90dManualEntries";
import {
  buildS90dSummarySheetModel,
  buildS90dSummaryWorkbook,
  buildSummaryColumnDefs,
  buildSummaryExcelFilename,
  dateKeyToExcelDate,
} from "./s90dSummaryExcel";
import {
  buildAllProductSummarySections,
  buildExportSummarySections,
  restrictSectionsToDateKeys,
} from "../../productionReport/productionSummarySections";
import { S90D_DEFECT_COLUMNS } from "./s90dDefectColumns";

const DAY_KEYS = ["2026-12-01", "2026-12-02", "2026-12-03"];

/** Nhập số liệu giống màn hình công đoạn: theo board id + ca 08~10. */
function fillProcess(store, process, entries, config) {
  let local = {};
  entries.forEach(({ dateKey, boardId, okQty, defects = {} }) => {
    local = updateProcessMonthShiftField(
      local, dateKey, process, boardId, "08~10", "okQty", okQty, config,
    );
    Object.entries(defects).forEach(([key, qty]) => {
      local = updateProcessMonthShiftField(
        local, dateKey, process, boardId, "08~10", key, qty, config,
      );
    });
  });
  return mergeProcessMonthIntoStore(
    store, Object.keys(local), process, local, config,
  );
}

function buildS90dFixture() {
  const config = S90D_MANUAL_ENTRY_CONFIG;
  let store = {};
  ["PRESS", "HAIRLINE", "ANODIZING"].forEach((process) => {
    const key = process.toLowerCase();
    const entries = [];
    ["2026-12-01", "2026-12-03"].forEach((dateKey, i) => {
      entries.push({
        dateKey,
        boardId: `${key}-coded`,
        okQty: 100 + i * 10,
        defects: { scratch: 3, dent: 1 },
      });
      entries.push({
        dateKey,
        boardId: `${key}-55-coded`,
        okQty: 50 + i * 5,
        defects: { burr: 2 },
      });
    });
    store = fillProcess(store, process, entries, config);
  });
  store = fillProcess(
    store,
    "ASSEMBLY",
    [
      { dateKey: "2026-12-01", boardId: "assembly-inzi-coded", okQty: 90, defects: { scratch: 1 } },
      { dateKey: "2026-12-01", boardId: "assembly-inzi-55-coded", okQty: 45 },
      { dateKey: "2026-12-03", boardId: "assembly-inzi-coded", okQty: 95 },
    ],
    config,
  );
  return buildMonthDailySummariesFromManual({
    store,
    dateKeys: DAY_KEYS,
    manualEntryConfig: config,
  });
}

function buildS95hFixture() {
  const config = S95H_MANUAL_ENTRY_CONFIG;
  const boards = [
    { boardId: "s95h65-deco", okQty: 90, defects: { scratch: 2 } },
    { boardId: "s95h65-chassis", okQty: 80, defects: { dent: 1 } },
    { boardId: "s95h55-deco", okQty: 70, defects: {} },
    { boardId: "s95h55-chassis", okQty: 60, defects: { burr: 1 } },
  ];
  let store = {};
  config.processes.forEach((process) => {
    const entries = [];
    ["2026-12-01", "2026-12-02"].forEach((dateKey) =>
      boards.forEach((board) => entries.push({ dateKey, ...board })),
    );
    store = fillProcess(store, process, entries, config);
  });
  return buildMonthDailySummariesFromManual({
    store,
    dateKeys: DAY_KEYS,
    manualEntryConfig: config,
  });
}

function sheetRows(worksheet) {
  const out = [];
  worksheet.eachRow({ includeEmpty: false }, (r, n) => out.push({ n, r }));
  return out;
}

async function roundTrip(workbook) {
  const buffer = await workbook.xlsx.writeBuffer();
  const loaded = new ExcelJS.Workbook();
  await loaded.xlsx.load(buffer);
  return loaded;
}

describe("buildAllProductSummarySections", () => {
  it("S90D → đủ 2 loại S90D65 + S90D55 (web chỉ hiện từng loại một)", () => {
    const sections = buildAllProductSummarySections({
      monthDailySummaries: buildS90dFixture(),
      manualEntryConfig: S90D_MANUAL_ENTRY_CONFIG,
    });
    expect(sections.map((s) => s.productCode)).toEqual(["S90D65", "S90D55"]);
  });

  it("S95H → đủ 4 loại Deco/Chassis × 65/55, không trùng", () => {
    const sections = buildAllProductSummarySections({
      monthDailySummaries: buildS95hFixture(),
      manualEntryConfig: S95H_MANUAL_ENTRY_CONFIG,
    });
    expect(sections.map((s) => s.productCode).sort()).toEqual(
      ["S95H55 Chassis", "S95H55 Deco", "S95H65 Chassis", "S95H65 Deco"].sort(),
    );
  });
});

describe("buildS90dSummarySheetModel", () => {
  const sections = buildAllProductSummarySections({
    monthDailySummaries: buildS90dFixture(),
    manualEntryConfig: S90D_MANUAL_ENTRY_CONFIG,
  });
  const s90d65 = sections.find((s) => s.productCode === "S90D65");

  const model = buildS90dSummarySheetModel({
    section: s90d65,
    monthDisplayLabel: "12/2026",
    processes: S90D_MANUAL_ENTRY_CONFIG.processes,
    processLabel: (p) => p,
    includeDays: true,
  });

  it("chỉ lấy ngày có số liệu, bỏ ngày trống", () => {
    expect(model.days.map((d) => d.dateKey)).toEqual([
      "2026-12-01",
      "2026-12-03",
    ]);
    expect(model.activeDays).toBe(2);
  });

  it("mỗi ngày có đủ công đoạn + TOTAL + dòng %", () => {
    const types = model.days[0].rows.map((r) => r.type);
    expect(types).toEqual([
      "process",
      "process",
      "process",
      "process",
      "total",
      "percent",
    ]);
  });

  it("khớp số liệu với bảng web: PRESS ngày 01 = 100 đạt + 4 NG", () => {
    const press = model.days[0].rows[0].values;
    expect(press.process).toBe("PRESS");
    expect(press.okQty).toBe(100);
    expect(press.ngQty).toBe(4);
    expect(press.totalQty).toBe(104);
    expect(press.defects.scratch).toBe(3);
    expect(press.product).toBe("S90D65");
  });

  it("cờ cảnh báo: ô lỗi ≥15% tổng NG và scratch/dent ở dòng TOTAL (theo logic web)", () => {
    const total = model.days[0].rows.find((r) => r.type === "total").values;
    expect(total.alerts.scratch).toBe(true);
    expect(total.alerts.dent).toBe(true);
    expect(total.alerts.burr).toBe(false);
  });

  it("loại 55 không lẫn số liệu loại 65", () => {
    const s55 = sections.find((s) => s.productCode === "S90D55");
    const m = buildS90dSummarySheetModel({
      section: s55,
      monthDisplayLabel: "12/2026",
      processes: S90D_MANUAL_ENTRY_CONFIG.processes,
      includeDays: true,
    });
    const press = m.days[0].rows[0].values;
    expect(press.okQty).toBe(50);
    expect(press.defects.scratch).toBe(0);
    expect(press.defects.burr).toBe(2);
  });

  it("trả null khi loại không có ngày nào có số liệu", () => {
    expect(
      buildS90dSummarySheetModel({
        section: { productCode: "X", monthDailySummaries: [], grandTotalSummary: null },
      }),
    ).toBeNull();
  });
});

describe("buildS90dSummaryWorkbook (S90D)", () => {
  it("1 file = 1 mã: sheet theo từng loại, đủ các ngày, có khối tổng tháng", async () => {
    const monthDailySummaries = buildS90dFixture();
    const workbook = await buildS90dSummaryWorkbook({
      sections: buildAllProductSummarySections({
        monthDailySummaries,
        manualEntryConfig: S90D_MANUAL_ENTRY_CONFIG,
      }),
      processes: S90D_MANUAL_ENTRY_CONFIG.processes,
      monthDisplayLabel: "12/2026",
      processLabel: (p) => p,
      includeDays: true,
    });
    const loaded = await roundTrip(workbook);

    expect(loaded.worksheets.map((w) => w.name)).toEqual(["S90D65", "S90D55"]);

    const ws = loaded.getWorksheet("S90D65");
    // header song ngữ + nhóm cột
    expect(ws.getCell(5, 1).value).toBe("Thông tin mã hàng");
    expect(ws.getCell(6, 2).value.richText.map((t) => t.text).join("")).toBe(
      "모델명\nMã hàng",
    );
    // ngày đầu: dòng PRESS ở hàng 7
    expect(ws.getCell(7, 1).value).toBeInstanceOf(Date);
    expect(ws.getCell(7, 1).value.toISOString().slice(0, 10)).toBe("2026-12-01");
    expect(ws.getCell(7, 3).value).toBe("PRESS");
    // tổng SL / SL đạt / SL NG
    expect(ws.getCell(7, 5).value).toBe(104);
    expect(ws.getCell(7, 6).value).toBe(100);
    expect(ws.getCell(7, 9).value).toBe(4);

    const texts = sheetRows(ws).map(({ r }) => String(r.getCell(1).value ?? ""));
    expect(texts.some((t) => t.startsWith("TỔNG THÁNG"))).toBe(true);

    // freeze panes: giữ 6 hàng header + cột ngày
    expect(ws.views[0]).toMatchObject({ state: "frozen", xSplit: 1, ySplit: 6 });
  });

  it("dòng TOTAL tô vàng, dòng % tô xanh, ô cảnh báo tô hồng", async () => {
    const monthDailySummaries = buildS90dFixture();
    const workbook = await buildS90dSummaryWorkbook({
      sections: buildAllProductSummarySections({
        monthDailySummaries,
        manualEntryConfig: S90D_MANUAL_ENTRY_CONFIG,
      }),
      processes: S90D_MANUAL_ENTRY_CONFIG.processes,
      monthDisplayLabel: "12/2026",
      includeDays: true,
    });
    const ws = (await roundTrip(workbook)).getWorksheet("S90D65");
    const argb = (r, c) => ws.getCell(r, c).fill?.fgColor?.argb;

    // ngày 1: PRESS, HAIRLINE, ANODIZING, ASSEMBLY, TOTAL (hàng 11), % (hàng 12)
    expect(ws.getCell(11, 3).value).toBe("TOTAL");
    expect(argb(11, 2)).toBe("FFFFFF00");
    expect(argb(12, 2)).toBe("FFDBEAFE");
    const scratchCol = 4 + 6 + 3 + 1; // info(4) + qty(6) + index "scratch" trong danh sách lỗi (3) + 1
    expect(ws.getCell(6, scratchCol).value.richText[1].text).toBe("Trầy, xước");
    // ô lỗi chiếm ≥15% tổng NG trên dòng thường → hồng (PRESS ngày 1, hàng 7)
    expect(argb(7, scratchCol)).toBe("FFFECDD3");
    // dòng TOTAL giữ vàng toàn dòng như web (CSS !important của dòng TOTAL thắng ô hồng)
    expect(argb(11, scratchCol)).toBe("FFFFFF00");
  });

  it("dòng ngày trống ('-') cho số 0 nhờ number format, % lưu dạng số thật", async () => {
    const monthDailySummaries = buildS90dFixture();
    const workbook = await buildS90dSummaryWorkbook({
      sections: buildAllProductSummarySections({
        monthDailySummaries,
        manualEntryConfig: S90D_MANUAL_ENTRY_CONFIG,
      }),
      processes: S90D_MANUAL_ENTRY_CONFIG.processes,
      monthDisplayLabel: "12/2026",
      includeDays: true,
    });
    const ws = (await roundTrip(workbook)).getWorksheet("S90D65");
    // PRESS: cột Tỷ lệ NG (cột 10) = 4/104
    expect(ws.getCell(7, 10).value).toBeCloseTo(0.038, 2);
    expect(ws.getCell(7, 10).numFmt).toBe("0.0%;-0.0%;0%");
    // ô lỗi = 0 → number format hiển thị "-"
    expect(ws.getCell(7, 11).numFmt).toBe('#,##0;-#,##0;"-"');
  });

  it("ném NO_SUMMARY_DATA khi tháng chưa có số liệu", async () => {
    const empty = buildMonthDailySummariesFromManual({
      store: {},
      dateKeys: DAY_KEYS,
      manualEntryConfig: S90D_MANUAL_ENTRY_CONFIG,
    });
    await expect(
      buildS90dSummaryWorkbook({
        sections: buildAllProductSummarySections({
          monthDailySummaries: empty,
          manualEntryConfig: S90D_MANUAL_ENTRY_CONFIG,
        }),
        processes: S90D_MANUAL_ENTRY_CONFIG.processes,
      }),
    ).rejects.toThrow("NO_SUMMARY_DATA");
  });
});

describe("buildS90dSummaryWorkbook (S95H)", () => {
  it("có thêm cột Mục tiêu + Hiệu suất, 4 sheet", async () => {
    const monthDailySummaries = buildS95hFixture();
    const workbook = await buildS90dSummaryWorkbook({
      sections: buildAllProductSummarySections({
        monthDailySummaries,
        manualEntryConfig: S95H_MANUAL_ENTRY_CONFIG,
      }),
      processes: S95H_MANUAL_ENTRY_CONFIG.processes,
      monthDisplayLabel: "12/2026",
      showTargetCols: true,
      includeDays: true,
    });
    const loaded = await roundTrip(workbook);
    expect(loaded.worksheets).toHaveLength(4);
    expect(loaded.worksheets.map((w) => w.name)).toContain("S95H65 Deco");

    const ws = loaded.getWorksheet("S95H65 Deco");
    const headers = [];
    ws.getRow(6).eachCell((c) =>
      headers.push(c.value.richText.map((t) => t.text).join("").split("\n")[1]),
    );
    expect(headers.slice(0, 9)).toEqual([
      "Ngày",
      "Mã hàng",
      "Công đoạn",
      "Phân loại",
      "Mục tiêu",
      "Tổng SL",
      "SL đạt",
      "Hiệu suất",
      "Tỷ lệ đạt",
    ]);
    // dòng MC ngày 01: mục tiêu 120, SL đạt 90 → hiệu suất 75%
    expect(ws.getCell(7, 3).value).toBe("MC");
    expect(ws.getCell(7, 5).value).toBe(120);
    expect(ws.getCell(7, 7).value).toBe(90);
    expect(ws.getCell(7, 8).value).toBeCloseTo(0.75, 3);
  });
});

describe("chỉ bảng Tổng (mặc định) — trùng tab Tổng", () => {
  it("không có dòng theo ngày; số liệu = grandTotalSummary của web", async () => {
    const monthDailySummaries = buildS90dFixture();
    const sections = buildAllProductSummarySections({
      monthDailySummaries,
      manualEntryConfig: S90D_MANUAL_ENTRY_CONFIG,
    });
    const workbook = await buildS90dSummaryWorkbook({
      sections,
      processes: S90D_MANUAL_ENTRY_CONFIG.processes,
      monthDisplayLabel: "12/2026",
      processLabel: (p) => p,
      showTargetCols: true, // bị bỏ qua: tab Tổng trên web ẩn cột Mục tiêu/Hiệu suất
    });
    const loaded = await roundTrip(workbook);
    expect(loaded.worksheets.map((w) => w.name)).toEqual(["S90D65", "S90D55"]);

    sections.forEach((section) => {
      const ws = loaded.getWorksheet(section.productCode);
      const grand = section.grandTotalSummary;
      // 6 hàng header/tiêu đề + 4 công đoạn + TOTAL + %
      expect(ws.rowCount).toBe(6 + grand.processDetails.length + 2);
      grand.processDetails.forEach((detail, i) => {
        const r = 7 + i;
        expect(ws.getCell(r, 1).value).toBe("12/2026");
        expect(ws.getCell(r, 3).value).toBe(detail.process);
        expect(ws.getCell(r, 5).value).toBe(detail.processRow.totalQty);
        expect(ws.getCell(r, 6).value).toBe(detail.processRow.okQty);
        expect(ws.getCell(r, 9).value).toBe(detail.processRow.ngQty);
      });
      const totalRow = 7 + grand.processDetails.length;
      expect(ws.getCell(totalRow, 3).value).toBe("TOTAL");
      expect(ws.getCell(totalRow, 5).value).toBe(grand.totalRow.totalQty);
      expect(ws.getCell(totalRow, 6).value).toBe(grand.totalRow.okQty);
      expect(ws.getCell(totalRow, 9).value).toBe(grand.totalRow.ngQty);
      // không có cột Mục tiêu/Hiệu suất
      expect(ws.getCell(6, 5).value.richText[1].text).toBe("Tổng SL");
    });
  });

  it("S95H: bảng Tổng không có cột Mục tiêu / Hiệu suất như web", async () => {
    const sections = buildAllProductSummarySections({
      monthDailySummaries: buildS95hFixture(),
      manualEntryConfig: S95H_MANUAL_ENTRY_CONFIG,
    });
    const workbook = await buildS90dSummaryWorkbook({
      sections,
      processes: S95H_MANUAL_ENTRY_CONFIG.processes,
      monthDisplayLabel: "12/2026",
      showTargetCols: true,
    });
    const loaded = await roundTrip(workbook);
    expect(loaded.worksheets).toHaveLength(4);
    const ws = loaded.getWorksheet("S95H65 Deco");
    const heads = [];
    ws.getRow(6).eachCell((c) =>
      heads.push(c.value.richText.map((x) => x.text).join("").split("\n")[1]),
    );
    expect(heads).not.toContain("Mục tiêu");
    expect(heads).not.toContain("Hiệu suất");
    expect(ws.rowCount).toBe(6 + 5 + 2);
  });
});

describe("xuất theo các ngày đã chọn (tab Theo ngày)", () => {
  const monthDailySummaries = buildS90dFixture();
  const config = S90D_MANUAL_ENTRY_CONFIG;

  it("restrictSectionsToDateKeys: tổng = cộng đúng các ngày được chọn", () => {
    const sections = buildAllProductSummarySections({
      monthDailySummaries,
      manualEntryConfig: config,
    });
    const both = restrictSectionsToDateKeys(
      sections,
      ["2026-12-01", "2026-12-03"],
      config,
    ).find((s) => s.productCode === "S90D65");
    const press = both.grandTotalSummary.processDetails[0].processRow;
    expect(press.okQty).toBe(100 + 110);
    expect(press.ngQty).toBe(4 + 4);

    const one = restrictSectionsToDateKeys(sections, ["2026-12-03"], config).find(
      (s) => s.productCode === "S90D65",
    );
    expect(one.monthDailySummaries.map((d) => d.dateKey)).toEqual(["2026-12-03"]);
    expect(one.grandTotalSummary.processDetails[0].processRow.okQty).toBe(110);
  });

  it("chỉ xuất đúng các ngày đã chọn + khối tổng của các ngày đó", async () => {
    const sections = buildExportSummarySections({
      monthDailySummaries,
      manualEntryConfig: config,
      dateKeys: ["2026-12-03"],
    });
    const workbook = await buildS90dSummaryWorkbook({
      sections,
      processes: config.processes,
      monthDisplayLabel: "12/2026",
      includeDays: true,
      totalDateLabel: "1 ngày",
      selectedDaysLabel: "12/03",
      labels: { monthTotalBanner: "TỔNG 1 NGÀY ĐÃ CHỌN" },
    });
    const ws = (await roundTrip(workbook)).getWorksheet("S90D65");

    // meta: có dòng "Các ngày: 12/03"
    expect(String(ws.getCell(2, 1).value.richText[0].text)).toContain(
      "Các ngày: 12/03",
    );
    // ngày duy nhất: 03/12, PRESS SL đạt 110
    expect(ws.getCell(7, 1).value.toISOString().slice(0, 10)).toBe("2026-12-03");
    expect(ws.getCell(7, 6).value).toBe(110);
    // không còn ngày 12/01 ở bất kỳ hàng nào
    const dates = [];
    ws.eachRow((r) => {
      const v = r.getCell(1).value;
      if (v instanceof Date) dates.push(v.toISOString().slice(0, 10));
    });
    expect(new Set(dates)).toEqual(new Set(["2026-12-03"]));
    // banner + khối tổng dùng nhãn "1 ngày"
    const col1 = [];
    ws.eachRow((r) => col1.push(String(r.getCell(1).value ?? "")));
    expect(col1.some((v) => v.startsWith("TỔNG 1 NGÀY ĐÃ CHỌN"))).toBe(true);
    expect(col1).toContain("1 ngày");
  });

  it("nhiều ngày: khối tổng cộng dồn; S95H có Mục tiêu nhân theo số ngày", async () => {
    const s95h = buildS95hFixture();
    const sections = buildExportSummarySections({
      monthDailySummaries: s95h,
      manualEntryConfig: S95H_MANUAL_ENTRY_CONFIG,
      dateKeys: ["2026-12-01", "2026-12-02"],
    });
    const workbook = await buildS90dSummaryWorkbook({
      sections,
      processes: S95H_MANUAL_ENTRY_CONFIG.processes,
      monthDisplayLabel: "12/2026",
      includeDays: true,
      showTargetCols: true,
      totalDateLabel: "2 ngày",
    });
    const ws = (await roundTrip(workbook)).getWorksheet("S95H65 Deco");
    // 2 ngày × (5 công đoạn + TOTAL + %) = 14 hàng, rồi banner, rồi khối tổng
    const bannerRow = 7 + 14;
    expect(String(ws.getCell(bannerRow, 1).value)).toContain("TỔNG");
    const firstTotalRow = bannerRow + 1; // MC
    expect(ws.getCell(firstTotalRow, 1).value).toBe("2 ngày");
    expect(ws.getCell(firstTotalRow, 3).value).toBe("MC");
    expect(ws.getCell(firstTotalRow, 5).value).toBe(240); // 120 × 2 ngày
    expect(ws.getCell(firstTotalRow, 7).value).toBe(180); // 90 + 90
  });

  it("không có số liệu ở các ngày đã chọn → NO_SUMMARY_DATA", async () => {
    const sections = buildExportSummarySections({
      monthDailySummaries,
      manualEntryConfig: config,
      dateKeys: ["2026-12-02"], // ngày trống
    });
    await expect(
      buildS90dSummaryWorkbook({
        sections,
        processes: config.processes,
        includeDays: true,
      }),
    ).rejects.toThrow("NO_SUMMARY_DATA");
  });

  it("tên file theo ngày chọn / theo tháng", () => {
    expect(
      buildSummaryExcelFilename({
        filePrefix: "S90D",
        monthKey: "2026-12",
        daysSuffix: "2026-12-01_2026-12-03",
      }),
    ).toBe("S90D_Theo_ngay_2026-12-01_2026-12-03.xlsx");
    expect(
      buildSummaryExcelFilename({ filePrefix: "S95H", monthKey: "2026-12" }),
    ).toBe("S95H_Tong_hop_2026-12.xlsx");
  });
});

describe("helpers", () => {
  it("cột bám đúng thứ tự bảng web", () => {
    const keys = buildSummaryColumnDefs().map((c) => c.key);
    expect(keys.slice(0, 10)).toEqual([
      "date",
      "product",
      "process",
      "classification",
      "totalQty",
      "okQty",
      "yield",
      "cumulative",
      "ngQty",
      "ngRate",
    ]);
    expect(keys).toHaveLength(10 + S90D_DEFECT_COLUMNS.length);
  });

  it("tên file riêng cho từng mã", () => {
    expect(
      buildSummaryExcelFilename({ filePrefix: "S90D", monthKey: "2026-12" }),
    ).toBe("S90D_Tong_hop_2026-12.xlsx");
    expect(
      buildSummaryExcelFilename({ filePrefix: "S95H", monthKey: "2026-12" }),
    ).toBe("S95H_Tong_hop_2026-12.xlsx");
  });

  it("dateKeyToExcelDate giữ đúng ngày (UTC)", () => {
    expect(dateKeyToExcelDate("2026-12-31").toISOString()).toBe(
      "2026-12-31T00:00:00.000Z",
    );
  });
});
