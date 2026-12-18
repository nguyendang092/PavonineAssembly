/**
 * Xuất bảng TỔNG sản lượng (đúng bảng của tab "Tổng") ra Excel.
 *
 * - Mỗi mã báo cáo (S90D, S95H, …) = 1 file riêng.
 * - Mỗi "loại" (S90D65 / S90D55, S95H65 Deco / Chassis …) = 1 sheet.
 * - Mỗi sheet chỉ có bảng tổng của tháng (không có từng ngày), lấy từ
 *   `section.grandTotalSummary` — cùng nguồn với tab Tổng trên web.
 * - Tùy chọn `includeDays` (dùng cho tab "Theo ngày") thêm từng ngày đã chọn, rồi
 *   khối "Tổng N ngày đã chọn" (section đã được thu hẹp bằng
 *   `restrictSectionsToDateKeys` nên tổng khớp với màn hình).
 * - Cột, nhãn song ngữ KO/VI, màu sắc, quy tắc tô hồng ô lỗi… bám theo bảng
 *   `S90dSummaryProcessTable` trên website.
 *
 * File này tách làm 2 lớp:
 *   1. `buildS90dSummarySheetModel` — thuần dữ liệu, không phụ thuộc ExcelJS (dễ test).
 *   2. `buildS90dSummaryWorkbook` / `exportS90dSummaryToExcel` — ghi + định dạng ExcelJS.
 */
import { downloadXlsxBuffer } from "@/utils/downloadXlsxBuffer";
import { loadExcelJS } from "@/utils/excelLibs";
import { S90D_DEFECT_COLUMNS } from "./s90dDefectColumns";
import {
  aggregateBoardRowsByProductGroup,
  isHighDefectCell,
  resolveS90dChainYieldPct,
  resolveS90dCumulativeYieldPct,
} from "./s90dDisplayUtils";
import {
  resolveS95hEfficiencyPct,
  resolveS95hTargetQty,
} from "./s95hProcessTargets";

const DEFAULT_SUMMARY_EXCEL_LABELS = Object.freeze({
  boardTitle: "BẢNG SẢN LƯỢNG",
  allDaysBadge: "Bảng tổng hợp tháng",
  monthTotalBanner: "TỔNG THÁNG",
  metaMonthYear: "Tháng/Năm",
  metaProductCode: "Mã hàng",
  activeDays: "Số ngày có dữ liệu",
  totalLabel: "TOTAL",
  defectRateRowLabel: "Tỷ lệ theo tổng SL →",
  groupProductInfo: "Thông tin mã hàng",
  groupQtyYield: "Số lượng & hiệu suất",
  groupDefects: "Chi tiết lỗi",
  kpiTotalQty: "Tổng số lượng",
  kpiOkQty: "Số lượng đạt",
  kpiNgQty: "Số lượng NG",
  kpiNgRate: "Tỷ lệ NG",
  metaDays: "Các ngày",
});

/* ------------------------------------------------------------------ */
/* Cột — cùng thứ tự và nhãn KO/VI với S90dSummaryProcessTable          */
/* ------------------------------------------------------------------ */

export function buildSummaryColumnDefs({ showTargetCols = false } = {}) {
  const cols = [
    { key: "date", ko: "일자", vi: "Ngày", group: "info", kind: "date", width: 10 },
    { key: "product", ko: "모델명", vi: "Mã hàng", group: "info", kind: "text", width: 18 },
    { key: "process", ko: "공정", vi: "Công đoạn", group: "info", kind: "text", width: 14 },
    { key: "classification", ko: "라인 구분", vi: "Phân loại", group: "info", kind: "text", width: 14 },
  ];
  if (showTargetCols) {
    cols.push({ key: "target", ko: "목표", vi: "Mục tiêu", group: "qty", kind: "qty", width: 11 });
  }
  cols.push(
    { key: "totalQty", ko: "총수량", vi: "Tổng SL", group: "qty", kind: "qty", width: 11 },
    { key: "okQty", ko: "양품수량", vi: "SL đạt", group: "qty", kind: "qty", width: 11 },
  );
  if (showTargetCols) {
    cols.push({ key: "efficiency", ko: "효율", vi: "Hiệu suất", group: "qty", kind: "pct", width: 11 });
  }
  cols.push(
    { key: "yield", ko: "수율", vi: "Tỷ lệ đạt", group: "qty", kind: "pct", width: 11 },
    { key: "cumulative", ko: "직진율", vi: "Tỷ lệ đạt thẳng", group: "qty", kind: "pct", width: 12 },
    { key: "ngQty", ko: "불량수량", vi: "SL NG", group: "qty", kind: "qty", width: 10 },
    { key: "ngRate", ko: "불량율", vi: "Tỷ lệ NG", group: "qty", kind: "pct", width: 10 },
  );
  S90D_DEFECT_COLUMNS.forEach(({ key, ko, vi }) => {
    cols.push({ key: `defect:${key}`, defectKey: key, ko, vi, group: "defect", kind: "defect", width: 11 });
  });
  return cols;
}

/* ------------------------------------------------------------------ */
/* Lớp 1 — dựng model dòng (không phụ thuộc ExcelJS)                    */
/* ------------------------------------------------------------------ */

function toNumberOrNull(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function resolveProcessDetails(summary) {
  if (summary?.processDetails?.length) return summary.processDetails;
  return (summary?.processRows ?? []).map((processRow) => ({
    process: processRow.process,
    processRow,
    boardRows: [],
    boardCount: 1,
  }));
}

/** "2026-07-01" → Date UTC 00:00 (hiển thị đúng ngày, không lệch múi giờ). */
export function dateKeyToExcelDate(dateKey) {
  const match = String(dateKey ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return String(dateKey ?? "");
  return new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
}

function buildRowValues({
  type,
  row,
  dateCell,
  productCode,
  processKey = "",
  processLabelText = "",
  totalNgQty,
  showTargetCols,
  targetDayCount,
  processes,
  labels,
}) {
  const isTotal = type === "total";
  const isPercent = type === "percent";
  const isBoardSub = type === "board";

  let product = row.productCode ?? "";
  if (isPercent) product = labels.defectRateRowLabel;
  else if (isBoardSub) product = String(row.productCode ?? row.label ?? "").trim();
  else if (isTotal) product = row.productCode || productCode || "";

  const processText = isTotal
    ? labels.totalLabel
    : isPercent
      ? ""
      : processLabelText;
  const classification = isPercent ? "" : isTotal ? labels.totalLabel : processLabelText;

  const target =
    showTargetCols && !isPercent && !isBoardSub
      ? resolveS95hTargetQty(processKey, {
          dayCount: targetDayCount,
          isTotal,
          processes,
        })
      : null;
  const efficiency =
    target != null ? resolveS95hEfficiencyPct(row.okQty, target) : null;

  const defects = {};
  const alerts = {};
  S90D_DEFECT_COLUMNS.forEach(({ key }) => {
    const qty = toNumberOrNull(row.defects?.[key]) ?? 0;
    defects[key] = qty;
    alerts[key] =
      !isPercent &&
      (isHighDefectCell(qty, totalNgQty) ||
        (isTotal && (key === "scratch" || key === "dent") && qty > 0));
  });

  return {
    date: isPercent || isBoardSub ? "" : dateCell,
    product,
    process: processText,
    classification,
    target,
    totalQty: isPercent ? null : toNumberOrNull(row.totalQty) ?? 0,
    okQty: isPercent ? null : toNumberOrNull(row.okQty) ?? 0,
    efficiency: isPercent ? null : efficiency,
    yield: isPercent ? null : resolveS90dChainYieldPct(row, { isTotal }),
    cumulative: isPercent ? null : resolveS90dCumulativeYieldPct(row, { isTotal }),
    ngQty: isPercent ? null : toNumberOrNull(row.ngQty) ?? 0,
    ngRate: isPercent ? null : toNumberOrNull(row.ngRatePct),
    defects,
    alerts,
  };
}

/** Dựng các dòng (process → board con → TOTAL → %) của MỘT bảng (1 ngày hoặc tổng tháng). */
function buildSummaryBoardRows(summary, ctx) {
  const {
    dateCell,
    productCode,
    processes = /** @type {readonly string[]} */ ([]),
    processLabel = (process) => process,
    keepCodeSlots = false,
    showTargetCols = false,
    targetDayCount = 1,
    labels,
  } = ctx;

  const totalNgQty = summary?.totalRow?.ngQty ?? 0;
  const base = {
    dateCell,
    productCode,
    totalNgQty,
    showTargetCols,
    targetDayCount,
    processes,
    labels,
  };
  const rows = [];

  resolveProcessDetails(summary).forEach((detail) => {
    const { process, processRow, boardRows = [] } = detail;
    const processLabelText = processLabel(process);
    const boards = aggregateBoardRowsByProductGroup(boardRows, { keepCodeSlots });
    const hasMultipleBoards = keepCodeSlots && boards.length >= 2;

    rows.push({
      type: "process",
      values: buildRowValues({
        ...base,
        type: "process",
        row: { ...processRow, productCode: productCode || processRow.productCode },
        processKey: process,
        processLabelText,
      }),
    });

    if (hasMultipleBoards) {
      boards.forEach((boardRow) => {
        rows.push({
          type: "board",
          values: buildRowValues({
            ...base,
            type: "board",
            row: { ...boardRow, defects: boardRow.defects ?? {} },
            processKey: process,
            processLabelText,
          }),
        });
      });
    }
  });

  if (summary?.totalRow) {
    rows.push({
      type: "total",
      values: buildRowValues({ ...base, type: "total", row: summary.totalRow }),
    });
  }
  if (summary?.percentRow) {
    rows.push({
      type: "percent",
      values: buildRowValues({ ...base, type: "percent", row: summary.percentRow }),
    });
  }
  return rows;
}

/**
 * Model của một sheet (một loại): tất cả ngày có số liệu + khối tổng tháng.
 * @returns {null | object} null nếu loại này không có ngày nào có số liệu.
 */
export function buildS90dSummarySheetModel({
  section,
  monthDisplayLabel = "",
  processes = /** @type {readonly string[]} */ ([]),
  processLabel,
  showTargetCols = false,
  keepCodeSlots = false,
  includeDays = false,
  totalDateLabel = "",
  selectedDaysLabel = "",
  labels: labelsInput = {},
}) {
  const labels = { ...DEFAULT_SUMMARY_EXCEL_LABELS, ...labelsInput };
  const productCode = section.productCode;
  const activeDaily = (section.monthDailySummaries ?? []).filter(
    (daily) => daily?.hasData,
  );
  const grand = section.grandTotalSummary;
  if (!activeDaily.length || !grand?.hasData) return null;

  const commonCtx = { processes, processLabel, keepCodeSlots, labels };

  const days = (includeDays ? activeDaily : []).map((daily) => ({
    dateKey: daily.dateKey,
    rows: buildSummaryBoardRows(daily, {
      ...commonCtx,
      dateCell: dateKeyToExcelDate(daily.dateKey),
      productCode: daily.productCode || productCode,
      showTargetCols,
      targetDayCount: 1,
    }),
  }));

  const monthRows = buildSummaryBoardRows(grand, {
        ...commonCtx,
        dateCell: totalDateLabel || monthDisplayLabel,
        productCode: grand.productCode || productCode,
        // Tab Tổng trên web ẩn cột Mục tiêu / Hiệu suất. Chế độ "theo ngày" thì
        // bảng tổng các ngày đã chọn có cột này (cộng dồn theo số ngày).
        showTargetCols: includeDays && showTargetCols,
        targetDayCount: Math.max(1, activeDaily.length),
      });

  const grandTotal = grand?.totalRow ?? {};
  return {
    sheetName: section.label || productCode,
    productCode,
    monthDisplayLabel,
    totalDateLabel: totalDateLabel || monthDisplayLabel,
    selectedDaysLabel,
    labels,
    columns: buildSummaryColumnDefs({
      showTargetCols: includeDays && showTargetCols,
    }),
    includeDays,
    activeDays: activeDaily.length,
    days,
    monthRows,
    kpi: {
      totalQty: toNumberOrNull(grandTotal.totalQty) ?? 0,
      okQty: toNumberOrNull(grandTotal.okQty) ?? 0,
      ngQty: toNumberOrNull(grandTotal.ngQty) ?? 0,
      ngRatePct: toNumberOrNull(grandTotal.ngRatePct),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Lớp 2 — ghi & định dạng bằng ExcelJS                                 */
/* ------------------------------------------------------------------ */

const COLOR = Object.freeze({
  border: "FFCBD5E1",
  dayEndBorder: "FF64748B",
  title: "FF1E1B4B",
  groupInfo: "FF6366F1",
  groupQty: "FF0D9488",
  groupDefect: "FF7C3AED",
  headInfo: "FFEEF2FF",
  headQty: "FFECFEFF",
  headTotalQty: "FFDBEAFE",
  headOk: "FFDCFCE7",
  headNg: "FFFEE2E2",
  headNgRate: "FFFECACA",
  headDefect: "FFF5F3FF",
  zebra: "FFFAFAFA",
  totalRow: "FFFFFF00",
  percentRow: "FFDBEAFE",
  percentText: "FF1E3A8A",
  colTotalQty: "FFEFF6FF",
  colOk: "FFF0FDF4",
  colNg: "FFFFF1F2",
  colYield: "FFF8FAFC",
  red: "FFDC2626",
  redDark: "FF991B1B",
  alert: "FFFECDD3",
  text: "FF0F172A",
  slate: "FF334155",
  metaFill: "FFEEF2FF",
  kpiFill: "FFF8FAFC",
  banner: "FF1E1B4B",
});

const NUM_FMT = Object.freeze({
  qty: '#,##0;-#,##0;"-"',
  pct: "0.0%;-0.0%;0%",
  date: "mm/dd",
});

const FONT_NAME = "Calibri";
const FIRST_DATA_ROW_GAP = 4; // 3 dòng tiêu đề + 1 dòng đệm

function fill(argb) {
  return { type: "pattern", pattern: "solid", fgColor: { argb } };
}

function thinBorder(argb = COLOR.border) {
  const side = { style: "thin", color: { argb } };
  return { top: side, left: side, bottom: side, right: side };
}

function dayEndBorder() {
  const thin = { style: "thin", color: { argb: COLOR.border } };
  return {
    top: thin,
    left: thin,
    right: thin,
    bottom: { style: "medium", color: { argb: COLOR.dayEndBorder } },
  };
}

function resolveSheetName(rawName, usedNames) {
  const cleaned =
    String(rawName ?? "")
      .replace(/[\\/?*[\]:]/g, "-")
      .trim()
      .slice(0, 31) || "Sheet";
  let name = cleaned;
  let n = 2;
  while (usedNames.has(name.toLowerCase())) {
    const suffix = ` (${n})`;
    name = `${cleaned.slice(0, 31 - suffix.length)}${suffix}`;
    n += 1;
  }
  usedNames.add(name.toLowerCase());
  return name;
}

function headFillFor(col) {
  if (col.group === "info") return COLOR.headInfo;
  if (col.group === "defect") return COLOR.headDefect;
  switch (col.key) {
    case "totalQty":
      return COLOR.headTotalQty;
    case "okQty":
      return COLOR.headOk;
    case "ngQty":
      return COLOR.headNg;
    case "ngRate":
      return COLOR.headNgRate;
    default:
      return COLOR.headQty;
  }
}

function colTintFor(col) {
  switch (col.key) {
    case "totalQty":
      return COLOR.colTotalQty;
    case "okQty":
      return COLOR.colOk;
    case "ngQty":
      return COLOR.colNg;
    case "yield":
      return COLOR.colYield;
    default:
      return null;
  }
}

function writeHeaderBlock(ws, model, headerRowStart) {
  const { columns, labels } = model;
  const lastCol = columns.length;

  // Hàng nhóm (Thông tin mã hàng | Số lượng & hiệu suất | Chi tiết lỗi)
  const groups = [
    { id: "info", text: labels.groupProductInfo, argb: COLOR.groupInfo },
    { id: "qty", text: labels.groupQtyYield, argb: COLOR.groupQty },
    { id: "defect", text: labels.groupDefects, argb: COLOR.groupDefect },
  ];
  groups.forEach(({ id, text, argb }) => {
    const idx = columns
      .map((col, i) => (col.group === id ? i + 1 : -1))
      .filter((i) => i > 0);
    if (!idx.length) return;
    const from = idx[0];
    const to = idx[idx.length - 1];
    if (to > from) ws.mergeCells(headerRowStart, from, headerRowStart, to);
    const cell = ws.getCell(headerRowStart, from);
    cell.value = text;
    for (let c = from; c <= to; c += 1) {
      const target = ws.getCell(headerRowStart, c);
      target.fill = fill(argb);
      target.border = thinBorder();
      target.font = { name: FONT_NAME, bold: true, size: 10, color: { argb: "FFFFFFFF" } };
      target.alignment = { horizontal: "center", vertical: "middle" };
    }
  });
  ws.getRow(headerRowStart).height = 22;

  // Hàng tiêu đề cột song ngữ (KO trên, VI dưới)
  const headerRow = headerRowStart + 1;
  columns.forEach((col, i) => {
    const cell = ws.getCell(headerRow, i + 1);
    cell.value = {
      richText: [
        { text: `${col.ko}\n`, font: { name: FONT_NAME, size: 8, color: { argb: "FF64748B" } } },
        { text: col.vi, font: { name: FONT_NAME, size: 9, bold: true, color: { argb: COLOR.slate } } },
      ],
    };
    cell.fill = fill(headFillFor(col));
    cell.border = thinBorder();
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    if (col.key === "ngRate") {
      cell.value = {
        richText: [
          { text: `${col.ko}\n`, font: { name: FONT_NAME, size: 8, color: { argb: COLOR.redDark } } },
          { text: col.vi, font: { name: FONT_NAME, size: 9, bold: true, color: { argb: COLOR.redDark } } },
        ],
      };
    }
  });
  ws.getRow(headerRow).height = 44;
  return { lastCol, headerRow };
}

function writeDataRow(ws, rowNumber, model, rowModel, { zebra, dayEnd }) {
  const { columns } = model;
  const { type, values } = rowModel;
  const isTotal = type === "total";
  const isPercent = type === "percent";
  const isBoardSub = type === "board";

  columns.forEach((col, i) => {
    const cell = ws.getCell(rowNumber, i + 1);
    let value;
    switch (col.kind) {
      case "defect":
        value = values.defects[col.defectKey];
        break;
      default:
        value = values[col.key];
    }

    // --- giá trị + định dạng số ---
    if (isPercent) {
      if (col.kind === "defect") {
        cell.value = Number(value) / 100 || 0;
        cell.numFmt = NUM_FMT.pct;
      } else {
        cell.value = value === "" || value == null ? null : value;
      }
    } else if (col.kind === "pct") {
      if (value == null) {
        cell.value = "-";
      } else {
        cell.value = Number(value) / 100;
        cell.numFmt = NUM_FMT.pct;
      }
    } else if (col.kind === "qty" || col.kind === "defect") {
      if (value == null) {
        cell.value = null;
      } else {
        cell.value = Number(value);
        cell.numFmt = NUM_FMT.qty;
      }
    } else if (col.kind === "date") {
      cell.value = value === "" ? null : value;
      if (value instanceof Date) cell.numFmt = NUM_FMT.date;
    } else {
      cell.value = value === "" ? null : value;
    }

    // --- nền ---
    /** @type {string | null} */
    let bg = zebra ? COLOR.zebra : null;
    const tint = colTintFor(col);
    if (tint && !isTotal && !isPercent) bg = tint;
    if (col.kind === "defect" && values.alerts[col.defectKey]) bg = COLOR.alert;
    // Trên web `.s90d-row-total td { background: #ffff00 !important }` thắng
    // `.s90d-cell-alert` (độ ưu tiên selector cao hơn) → dòng TOTAL luôn vàng toàn dòng.
    if (isTotal) bg = COLOR.totalRow;
    if (isPercent) bg = COLOR.percentRow;
    cell.fill = bg ? fill(bg) : fill("FFFFFFFF");

    // --- chữ ---
    /** @type {string} */
    let color = COLOR.text;
    let bold = false;
    let size = 10;
    if (col.key === "date" || col.key === "process" || col.key === "totalQty") bold = true;
    if (col.key === "ngQty" || col.key === "ngRate") {
      color = COLOR.red;
      bold = col.key === "ngRate" || isTotal;
    }
    if (isTotal) bold = true;
    if (isPercent) {
      color = COLOR.percentText;
      bold = true;
    }
    if (col.key === "product") size = 9;
    if (isBoardSub && (col.key === "process" || col.key === "product")) {
      bold = col.key === "process";
    }
    cell.font = { name: FONT_NAME, size, bold, color: { argb: color } };

    cell.border = dayEnd ? dayEndBorder() : thinBorder();
    cell.alignment = {
      horizontal: isBoardSub && col.key === "product" ? "left" : "center",
      vertical: "middle",
      wrapText: isPercent && col.key === "product",
      indent: isBoardSub && col.key === "product" ? 1 : 0,
    };
  });

  ws.getRow(rowNumber).height = isPercent ? 20 : 19;
}

/**
 * @param {any} ws
 * @param {number} rowNumber
 * @param {number} lastCol
 * @param {any[]} richText
 * @param {{ fillArgb?: string, height?: number }} options
 */
function writeMergedLine(ws, rowNumber, lastCol, richText, { fillArgb, height = 20 }) {
  ws.mergeCells(rowNumber, 1, rowNumber, lastCol);
  const cell = ws.getCell(rowNumber, 1);
  cell.value = { richText };
  cell.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  for (let c = 1; c <= lastCol; c += 1) {
    const target = ws.getCell(rowNumber, c);
    if (fillArgb) target.fill = fill(fillArgb);
  }
  ws.getRow(rowNumber).height = height;
}

function formatQty(value) {
  return Number(value || 0).toLocaleString("vi-VN");
}

function formatPct(value) {
  if (value == null) return "-";
  return `${Number(value).toLocaleString("vi-VN")}%`;
}

function writeSheet(workbook, model, usedNames) {
  const { columns, labels } = model;
  const lastCol = columns.length;
  const name = resolveSheetName(model.sheetName, usedNames);
  const groupRow = FIRST_DATA_ROW_GAP + 1;
  const headerRow = groupRow + 1;

  const ws = workbook.addWorksheet(name, {
    views: [
      { state: "frozen", xSplit: 1, ySplit: headerRow, showGridLines: false },
    ],
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });
  ws.properties.tabColor = { argb: COLOR.groupInfo };
  ws.pageSetup.printTitlesRow = `${groupRow}:${headerRow}`;

  columns.forEach((col, i) => {
    ws.getColumn(i + 1).width = col.width;
  });

  // --- 3 dòng tiêu đề ---
  writeMergedLine(
    ws,
    1,
    lastCol,
    [
      { text: `${labels.boardTitle}  `, font: { name: FONT_NAME, size: 15, bold: true, color: { argb: COLOR.title } } },
      { text: `${model.productCode}`, font: { name: FONT_NAME, size: 15, bold: true, color: { argb: COLOR.groupInfo } } },
      { text: `   ·   ${labels.allDaysBadge}`, font: { name: FONT_NAME, size: 11, bold: true, color: { argb: COLOR.slate } } },
    ],
    { height: 28 },
  );
  writeMergedLine(
    ws,
    2,
    lastCol,
    [
      {
        text:
          `${labels.metaMonthYear}: ${model.monthDisplayLabel}     |     ` +
          `${labels.metaProductCode}: ${model.productCode}     |     ` +
          (model.selectedDaysLabel
            ? `${labels.metaDays}: ${model.selectedDaysLabel}     |     `
            : "") +
          `${labels.activeDays}: ${model.activeDays}`,
        font: { name: FONT_NAME, size: 10, bold: true, color: { argb: COLOR.slate } },
      },
    ],
    { fillArgb: COLOR.metaFill, height: 20 },
  );
  writeMergedLine(
    ws,
    3,
    lastCol,
    [
      {
        text:
          `${labels.kpiTotalQty}: ${formatQty(model.kpi.totalQty)}     |     ` +
          `${labels.kpiOkQty}: ${formatQty(model.kpi.okQty)}     |     ` +
          `${labels.kpiNgQty}: ${formatQty(model.kpi.ngQty)}     |     ` +
          `${labels.kpiNgRate}: ${formatPct(model.kpi.ngRatePct)}`,
        font: { name: FONT_NAME, size: 10, bold: true, color: { argb: COLOR.slate } },
      },
    ],
    { fillArgb: COLOR.kpiFill, height: 20 },
  );
  ws.getRow(4).height = 6;

  // --- header bảng ---
  writeHeaderBlock(ws, model, groupRow);

  // --- các ngày ---
  let rowNumber = headerRow + 1;
  model.days.forEach((day) => {
    day.rows.forEach((rowModel, index) => {
      writeDataRow(ws, rowNumber, model, rowModel, {
        zebra: index % 2 === 1,
        dayEnd: rowModel.type === "percent",
      });
      rowNumber += 1;
    });
  });

  // --- khối tổng tháng ---
  if (model.monthRows.length) {
    if (model.days.length) {
      ws.mergeCells(rowNumber, 1, rowNumber, lastCol);
      const banner = ws.getCell(rowNumber, 1);
      banner.value = `${labels.monthTotalBanner}  ·  ${model.productCode}`;
      banner.font = { name: FONT_NAME, size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      banner.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
      for (let c = 1; c <= lastCol; c += 1) ws.getCell(rowNumber, c).fill = fill(COLOR.banner);
      ws.getRow(rowNumber).height = 22;
      rowNumber += 1;
    }

    model.monthRows.forEach((rowModel, index) => {
      writeDataRow(ws, rowNumber, model, rowModel, {
        zebra: index % 2 === 1,
        dayEnd: rowModel.type === "percent",
      });
      rowNumber += 1;
    });
  }

  return ws;
}

function buildSectionsForExport({
  sections,
  monthDailySummaries,
  grandTotalSummary,
  defaultProductCode,
}) {
  if (sections?.length) return sections;
  // Mã không chia loại → xuất một sheet duy nhất từ toàn bộ dữ liệu tháng.
  return [
    {
      productCode: defaultProductCode || "Summary",
      label: defaultProductCode || "Summary",
      monthDailySummaries: monthDailySummaries ?? [],
      grandTotalSummary,
    },
  ];
}

/**
 * Dựng workbook (chưa tải về). Ném lỗi `NO_SUMMARY_DATA` nếu không có ngày nào có số liệu.
 */
export async function buildS90dSummaryWorkbook({
  sections,
  monthDailySummaries,
  grandTotalSummary,
  defaultProductCode,
  processes = /** @type {readonly string[]} */ ([]),
  monthDisplayLabel = "",
  processLabel,
  showTargetCols = false,
  keepCodeSlots = false,
  includeDays = false,
  totalDateLabel = "",
  selectedDaysLabel = "",
  labels,
  ExcelJSLib = null,
}) {
  const ExcelJS = ExcelJSLib ?? (await loadExcelJS());
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Pavonine Assembly";
  workbook.created = new Date();

  const exportSections = buildSectionsForExport({
    sections,
    monthDailySummaries,
    grandTotalSummary,
    defaultProductCode,
  });

  const usedNames = new Set();
  let sheetCount = 0;
  exportSections.forEach((section) => {
    const model = buildS90dSummarySheetModel({
      section,
      monthDisplayLabel,
      processes,
      processLabel,
      showTargetCols,
      keepCodeSlots,
      includeDays,
      totalDateLabel,
      selectedDaysLabel,
      labels,
    });
    if (!model) return;
    writeSheet(workbook, model, usedNames);
    sheetCount += 1;
  });

  if (!sheetCount) throw new Error("NO_SUMMARY_DATA");
  return workbook;
}

export function buildSummaryExcelFilename({
  filePrefix = "S90D",
  monthKey = "",
  daysSuffix = "",
}) {
  const safePrefix = String(filePrefix || "S90D").replace(/[^\w-]+/g, "_");
  const safeMonth = String(monthKey || "").replace(/[^\w-]+/g, "_");
  const safeDays = String(daysSuffix || "").replace(/[^\w-]+/g, "_");
  // Có hậu tố ngày → xuất theo ngày đã chọn; không → bảng Tổng của tháng.
  if (safeDays) return `${safePrefix}_Theo_ngay_${safeDays}.xlsx`;
  return `${safePrefix}_Tong_hop${safeMonth ? `_${safeMonth}` : ""}.xlsx`;
}

export async function exportS90dSummaryToExcel({
  filePrefix = "S90D",
  monthKey = "",
  daysSuffix = "",
  ...workbookOptions
}) {
  const workbook = await buildS90dSummaryWorkbook(/** @type {any} */ (workbookOptions));
  const buffer = await workbook.xlsx.writeBuffer();
  downloadXlsxBuffer(
    buffer,
    buildSummaryExcelFilename({ filePrefix, monthKey, daysSuffix }),
  );
}
