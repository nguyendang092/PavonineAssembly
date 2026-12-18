import { describe, expect, it } from "vitest";
import {
  buildByDateData,
  buildByEmployeeData,
  buildDetailRows,
  buildDonutByErrorTypeData,
  buildHeatmapData,
  buildMcDefectHeatmapColumnHeader,
  buildMonthOptions,
  buildPreviousMonthRows,
  estimateMcDefectEmployeeAxisWidth,
  filterMcDefectRows,
  formatMcDefectChartFullDate,
  formatMcDefectChartPeriodLabel,
  formatMcDefectPercent,
  heatColor,
  makeCompositeKey,
  makeFirebaseSafeKey,
  makeReadableRecordKey,
  parseMcDefectReportSnapshot,
  shouldShowMcDefectMonthOnAxis,
} from "./dataAggregations";
import { DEFAULT_DEPARTMENT, MC_DEFECT_FILTER_ALL } from "./constants";

const ALL = MC_DEFECT_FILTER_ALL;

const row = (date, employee, errorCount, extra = {}) => ({
  date,
  employee,
  errorCount,
  department: "MC",
  errorType: "Poorwork",
  note: "",
  ...extra,
});

describe("khoá Firebase", () => {
  it("makeFirebaseSafeKey bỏ ký tự cấm, gộp khoảng trắng, rỗng → unknown", () => {
    expect(makeFirebaseSafeKey("  Nguyễn  Văn.A#1 ")).toBe("nguyễn-văn_a_1");
    expect(makeFirebaseSafeKey("a/b[c]$d")).toBe("a_b_c__d");
    expect(makeFirebaseSafeKey("   ")).toBe("unknown");
    expect(makeFirebaseSafeKey(null)).toBe("unknown");
  });

  it("makeCompositeKey không phân biệt hoa thường / khoảng trắng thừa", () => {
    const a = makeCompositeKey({ date: "2026-05-01", employee: "Lê  Hà", department: "MC", errorType: "Dent" });
    const b = makeCompositeKey({ date: "2026-05-01", employee: "lê hà", department: "mc", errorType: "DENT" });
    expect(a).toBe(b);
    expect(makeCompositeKey({ date: "2026-05-01", employee: "X" })).toBe(
      `2026-05-01||x||${DEFAULT_DEPARTMENT.toLowerCase()}||${DEFAULT_DEPARTMENT.toLowerCase()}`,
    );
  });

  it("makeReadableRecordKey ghép ba phần bằng __", () => {
    expect(makeReadableRecordKey({ employee: "Lê Hà", department: "MC", errorType: "Dent" })).toBe(
      "lê-hà__mc__dent",
    );
  });
});

describe("parseMcDefectReportSnapshot", () => {
  it("trả mảng rỗng với dữ liệu không hợp lệ", () => {
    expect(parseMcDefectReportSnapshot(null)).toEqual([]);
    expect(parseMcDefectReportSnapshot("x")).toEqual([]);
  });

  it("làm phẳng theo ngày, chuẩn hoá chữ, bỏ dòng thiếu nhân viên, sắp ngày mới trước", () => {
    const rows = parseMcDefectReportSnapshot({
      "2026-05-01": {
        k1: { employee: " Lê  Hà ", errorCount: "2", note: " a  b " },
        k2: { employee: "", errorCount: 9 },
      },
      "2026-05-03": { k3: { employee: "An", department: "QC", errorType: "Dent", errorCount: 1 } },
      "2026-05-02": null,
    });
    expect(rows.map((r) => r.id)).toEqual(["2026-05-03/k3", "2026-05-01/k1"]);
    expect(rows[1]).toMatchObject({
      date: "2026-05-01",
      employee: "Lê Hà",
      department: DEFAULT_DEPARTMENT,
      errorCount: 2,
      note: "a b",
    });
  });
});

describe("lọc và tổng hợp", () => {
  const rows = [
    row("2026-04-30", "An", 1),
    row("2026-05-01", "An", 2),
    row("2026-05-01", "Bình", 3, { department: "QC", errorType: "Dent" }),
    row("2026-05-02", "An", 4, { note: "ghi chú" }),
  ];

  it("filterMcDefectRows: ALL bỏ qua tiêu chí, các tiêu chí khác AND với nhau", () => {
    const base = { reportMonth: ALL, reportDepartment: ALL, reportEmployee: ALL, reportErrorType: ALL };
    expect(filterMcDefectRows(rows, base)).toHaveLength(4);
    expect(filterMcDefectRows(rows, { ...base, reportMonth: "2026-05" })).toHaveLength(3);
    expect(filterMcDefectRows(rows, { ...base, reportMonth: "2026-05", reportEmployee: "An" })).toHaveLength(2);
    expect(filterMcDefectRows(rows, { ...base, reportErrorType: "Dent" })).toHaveLength(1);
  });

  it("buildMonthOptions: tháng duy nhất, tăng dần", () => {
    expect(buildMonthOptions(rows)).toEqual(["2026-04", "2026-05"]);
    expect(buildMonthOptions([])).toHaveLength(1);
  });

  it("buildByDateData cộng lỗi theo ngày, sắp tăng dần", () => {
    expect(buildByDateData(rows)).toEqual([
      { date: "2026-04-30", errorCount: 1 },
      { date: "2026-05-01", errorCount: 5 },
      { date: "2026-05-02", errorCount: 4 },
    ]);
  });

  it("buildByEmployeeData cộng theo người, nhiều lỗi trước, cắt theo limit", () => {
    expect(buildByEmployeeData(rows)).toEqual([
      { employee: "An", errorCount: 7 },
      { employee: "Bình", errorCount: 3 },
    ]);
    expect(buildByEmployeeData(rows, 1)).toHaveLength(1);
  });

  it("buildDonutByErrorTypeData tính phần trăm trên tổng", () => {
    const donut = buildDonutByErrorTypeData(rows);
    expect(donut.map((d) => [d.name, d.value])).toEqual([
      ["Poorwork", 7],
      ["Dent", 3],
    ]);
    expect(donut[0].percent).toBeCloseTo(70);
    expect(buildDonutByErrorTypeData([])).toEqual([]);
  });

  it("buildHeatmapData: nhân viên theo tổng giảm dần, ô = tổng lỗi theo người + ngày", () => {
    const heat = buildHeatmapData(rows, null, buildByDateData(rows));
    expect(heat.employees).toEqual(["An", "Bình"]);
    expect(heat.days).toEqual(["2026-04-30", "2026-05-01", "2026-05-02"]);
    expect(heat.map.get("An__2026-05-01")).toBe(2);
    expect(heat.employeeTotals.get("Bình")).toBe(3);
  });

  it("buildDetailRows gộp theo người + bộ phận, giữ ngày mới nhất và ghi chú đầu tiên", () => {
    const detail = buildDetailRows(rows);
    expect(detail[0]).toEqual({
      employee: "An",
      department: "MC",
      totalError: 7,
      latestDate: "2026-05-02",
      note: "ghi chú",
    });
  });

  it("buildPreviousMonthRows: tháng 1 lùi về tháng 12 năm trước; ALL → rỗng", () => {
    expect(buildPreviousMonthRows(rows, "2026-05")).toHaveLength(1);
    expect(buildPreviousMonthRows([row("2025-12-31", "An", 1)], "2026-01")).toHaveLength(1);
    expect(buildPreviousMonthRows(rows, ALL)).toEqual([]);
  });
});

describe("nhãn và định dạng", () => {
  it("formatMcDefectPercent", () => {
    expect(formatMcDefectPercent(12.345)).toBe("12.3%");
    expect(formatMcDefectPercent("x")).toBe("0%");
  });

  it("formatMcDefectChartPeriodLabel theo tháng chọn, theo dữ liệu, và tiếng Hàn", () => {
    expect(formatMcDefectChartPeriodLabel("2026-05", [])).toBe("Năm 2026 · Tháng 5/2026");
    expect(formatMcDefectChartPeriodLabel("2026-05", [], "ko")).toBe("2026년 · 5월");
    expect(formatMcDefectChartPeriodLabel(ALL, [{ date: "2026-05-01" }, { date: "2026-05-09" }])).toBe(
      "Năm 2026 · Tháng 5/2026",
    );
    expect(formatMcDefectChartPeriodLabel(ALL, [{ date: "2025-05-01" }, { date: "2026-05-09" }])).toBe(
      "Năm 2025 – 2026",
    );
    expect(formatMcDefectChartPeriodLabel(ALL, [])).toBe("");
  });

  it("formatMcDefectChartFullDate", () => {
    expect(formatMcDefectChartFullDate("2026-05-03")).toBe("03/05/2026");
    expect(formatMcDefectChartFullDate("2026-05-03", "ko")).toBe("2026년 05월 03일");
    expect(formatMcDefectChartFullDate("abc")).toBe("abc");
  });

  it("buildMcDefectHeatmapColumnHeader nhóm cột theo tháng", () => {
    const header = buildMcDefectHeatmapColumnHeader(["2026-05-02", "2026-04-30", "2026-05-01"]);
    expect(header.spansMultipleMonths).toBe(true);
    expect(header.monthGroups.map((g) => g.label)).toEqual(["Tháng 4/2026", "Tháng 5/2026"]);
    expect(header.monthGroups[1].dayColumns.map((c) => c.dayLabel)).toEqual(["1", "2"]);
  });

  it("shouldShowMcDefectMonthOnAxis chỉ hiện khi sang tháng mới", () => {
    expect(shouldShowMcDefectMonthOnAxis("2026-05-01", null)).toBe(true);
    expect(shouldShowMcDefectMonthOnAxis("2026-05-02", "2026-05-01")).toBe(false);
    expect(shouldShowMcDefectMonthOnAxis("2026-06-01", "2026-05-31")).toBe(true);
  });

  it("estimateMcDefectEmployeeAxisWidth nằm trong khoảng 72–200", () => {
    expect(estimateMcDefectEmployeeAxisWidth([])).toBe(96);
    expect(estimateMcDefectEmployeeAxisWidth(["A"])).toBe(72);
    expect(estimateMcDefectEmployeeAxisWidth(["x".repeat(80)])).toBe(200);
  });

  it("heatColor theo ngưỡng", () => {
    expect([0, 1, 3, 5, 6].map(heatColor)).toEqual(["#ffffff", "#fef9c3", "#fde68a", "#fca5a5", "#ef4444"]);
  });
});
