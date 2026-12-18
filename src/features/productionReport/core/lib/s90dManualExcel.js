import {
  S90D_DEFECT_COLUMNS,
  S90D_PROCESSES,
  normalizeS90dProcess,
} from "./s90dDefectColumns";
import {
  ensureDayEntry,
  DEFAULT_PRODUCT_CODE,
  ensureProcessBoardAtIndex,
  getProcessEntry,
  normalizeManualStore,
  parseNonNegativeInt,
  resolveProcessBoards,
  updateManualProductCode,
  updateManualShiftField,
} from "./s90dManualEntries";
import { S90D_SHIFT_SLOTS, resolveShiftSlotKey } from "./s90dShiftSlots";
import { formatS90dTypeSlotLabel, orderBoardsByCodeSlot } from "./s90dEntryBoardSpecs";
import { resolveManualEntryConfig } from "./s90dManualEntryReportConfig";

/** @typedef {import("./s90dManualEntryReportConfig.js").ManualEntryConfigInput} ConfigInput */

const BASE_HEADERS = Object.freeze([
  "Ngày",
  "Công đoạn",
  "Bảng",
  "Ca",
  "Mã hàng",
  "SL đạt",
]);

/** Cột "Type" (TOP / BOTTOM) chỉ có ở mẫu bật `excelTypeColumn` (R9J), đứng sau "Mã hàng". */
const TYPE_HEADER = "Type";

function configHasTypeColumn(config) {
  return Boolean(config?.excelTypeColumn);
}

export function buildS90dExcelHeaders(configInput = /** @type {ConfigInput} */ (null)) {
  const config = configInput ? resolveManualEntryConfig(configInput) : null;
  const base = configHasTypeColumn(config)
    ? [...BASE_HEADERS.slice(0, 5), TYPE_HEADER, ...BASE_HEADERS.slice(5)]
    : BASE_HEADERS;
  return [...base, ...S90D_DEFECT_COLUMNS.map(({ vi }) => vi)];
}

async function loadXlsx() {
  const mod = await import("@e965/xlsx");
  return mod.default ?? mod;
}

function trimCell(value) {
  return value === undefined || value === null ? "" : String(value).trim();
}

function normalizeHeader(value) {
  return trimCell(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ");
}

function parseExcelDate(value, workbook) {
  if (value == null || value === "") return "";

  const fmt = (y, m, d) =>
    y && m && d
      ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      : "";

  if (typeof value === "number" && Number.isFinite(value)) {
    const date1904 = Boolean(workbook?.Workbook?.WBProps?.date1904);
    const utcDays = date1904 ? value : value - 25569;
    const parsed = new Date(Math.round(utcDays * 86400 * 1000));
    if (!Number.isNaN(parsed.getTime())) {
      return fmt(
        parsed.getUTCFullYear(),
        parsed.getUTCMonth() + 1,
        parsed.getUTCDate(),
      );
    }
  }

  if (value instanceof Date && !Number.isNaN(value)) {
    return fmt(
      value.getFullYear(),
      value.getMonth() + 1,
      value.getDate(),
    );
  }

  const str = trimCell(value);
  if (!str) return "";

  const iso = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) return fmt(+iso[1], +iso[2], +iso[3]);

  const dmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) return fmt(+dmy[3], +dmy[2], +dmy[1]);

  return "";
}

export function normalizeExcelShiftSlot(value) {
  const text = trimCell(value).replace(/[–—]/g, "-");
  if (!text) return "";
  const withTilde = text.replace(/-/g, "~");
  const resolved = resolveShiftSlotKey(withTilde);
  return S90D_SHIFT_SLOTS.includes(resolved) ? resolved : "";
}

function normalizeExcelProcess(value, processes = S90D_PROCESSES) {
  const raw = trimCell(value).toUpperCase();
  if (processes.includes(raw)) return raw;
  const normalized = normalizeS90dProcess(raw);
  if (normalized && processes.includes(normalized)) return normalized;
  return normalizeS90dProcess(value);
}

function buildHeaderIndexMap(headerRow) {
  const expected = buildS90dExcelHeaders();
  const matchesTemplate =
    headerRow.length >= expected.length &&
    expected.every(
      (label, index) => normalizeHeader(headerRow[index]) === normalizeHeader(label),
    );

  if (matchesTemplate) {
    return {
      dateKey: 0,
      process: 1,
      boardIndex: 2,
      shiftSlot: 3,
      productCode: 4,
      okQty: 5,
      defects: Object.fromEntries(
        S90D_DEFECT_COLUMNS.map(({ key }, index) => [key, index + 6]),
      ),
      legacyTape: -1,
    };
  }

  const normalizedHeaders = headerRow.map((cell) => normalizeHeader(cell));
  if (
    normalizedHeaders[0] === "ngay" &&
    normalizedHeaders[1] === "cong doan" &&
    (normalizedHeaders[2] === "ca" || String(headerRow[2] ?? "").trim().toLowerCase() === "ca") &&
    normalizedHeaders[3] === "ma hang" &&
    (normalizedHeaders[4] === "sl dat" || normalizedHeaders[4]?.startsWith("sl"))
  ) {
    return {
      dateKey: 0,
      process: 1,
      boardIndex: -1,
      shiftSlot: 2,
      productCode: 3,
      okQty: 4,
      defects: Object.fromEntries(S90D_DEFECT_COLUMNS.map(({ key }) => [key, -1])),
      legacyTape: -1,
    };
  }

  const map = {
    dateKey: -1,
    process: -1,
    boardIndex: -1,
    shiftSlot: -1,
    productCode: -1,
    okQty: -1,
    codeSlot: -1,
    defects: Object.fromEntries(S90D_DEFECT_COLUMNS.map(({ key }) => [key, -1])),
    legacyTape: -1,
  };

  headerRow.forEach((cell, index) => {
    const header = normalizeHeader(cell);
    if (!header) return;

    if (["ngay", "date", "ngay san xuat"].includes(header)) {
      map.dateKey = index;
      return;
    }
    if (["cong doan", "process", "bo phan"].includes(header)) {
      map.process = index;
      return;
    }
    if (["bang", "board", "table"].includes(header)) {
      map.boardIndex = index;
      return;
    }
    if (["ca", "shift", "khung gio", "line"].includes(header)) {
      map.shiftSlot = index;
      return;
    }
    if (["ma hang", "product code", "productcode"].includes(header)) {
      map.productCode = index;
      return;
    }
    if (header === "type" || header === "loai") {
      map.codeSlot = index;
      return;
    }
    if (["sl dat", "ok", "ok qty", "so luong dat"].includes(header)) {
      map.okQty = index;
      return;
    }

    S90D_DEFECT_COLUMNS.forEach(({ key, vi, shortVi }) => {
      const candidates = [
        normalizeHeader(vi),
        normalizeHeader(shortVi),
        normalizeHeader(key),
      ];
      if (candidates.includes(header)) {
        map.defects[key] = index;
      }
    });

    if (header === "mau" || header === "loi mau") {
      map.defects.color = index;
    }
    if (
      header === "troc son" ||
      header === "loi troc son" ||
      header === "peeling" ||
      header.includes("박리")
    ) {
      map.defects.paintPeel = index;
    }
    if (
      header === "loi nhuom" ||
      header === "nhuom" ||
      header === "tape" ||
      header.includes("피막")
    ) {
      map.legacyTape = index;
    }
  });

  if (normalizedHeaders.includes("ngay") && map.dateKey < 0) {
    map.dateKey = normalizedHeaders.indexOf("ngay");
  }
  if (normalizedHeaders.includes("cong doan") && map.process < 0) {
    map.process = normalizedHeaders.indexOf("cong doan");
  }
  if (normalizedHeaders.includes("ca") && map.shiftSlot < 0) {
    map.shiftSlot = normalizedHeaders.indexOf("ca");
  }
  if (normalizedHeaders.includes("ma hang") && map.productCode < 0) {
    map.productCode = normalizedHeaders.indexOf("ma hang");
  }
  if (normalizedHeaders.includes("sl dat") && map.okQty < 0) {
    map.okQty = normalizedHeaders.indexOf("sl dat");
  }

  return map;
}

/**
 * Dữ liệu nhập theo từng bảng (không gộp): mã chia Type thì mỗi Type một dòng riêng,
 * có cột "Type". Dùng đúng công đoạn + bảng của cấu hình báo cáo (S90D, R9J…).
 */
export function buildS90dExcelRowsFromStore(store, monthDayKeys, options = {}) {
  const {
    processFilter = null,
    config: configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
    // VD S90D ["E", "D"]: dòng Type E xuất trước Type D (giống tab nhập liệu).
    codeSlotDisplayOrder = null,
  } = options;
  const config = resolveManualEntryConfig(configInput);
  const allProcesses = config.processes?.length ? config.processes : S90D_PROCESSES;
  const processes = processFilter
    ? allProcesses.filter((process) => process === processFilter)
    : allProcesses;
  const withType = configHasTypeColumn(config);
  const fallbackCode = config.defaultProductCode || DEFAULT_PRODUCT_CODE;

  const rows = [];
  monthDayKeys.forEach((dateKey) => {
    processes.forEach((process) => {
      const processDayEntry = getProcessEntry(store, dateKey, process, config);
      const boards = resolveProcessBoards(processDayEntry, process, config);
      // Cột "Bảng" giữ số thứ tự lưu (D = 1, E = 2) để file cũ / mới nhập lại đều đúng bảng;
      // chỉ thứ tự dòng đổi theo thứ tự hiển thị.
      orderBoardsByCodeSlot(boards, codeSlotDisplayOrder).forEach(
        (board) => {
          const boardIndex = boards.indexOf(board);
          S90D_SHIFT_SLOTS.forEach((shiftSlot) => {
            const shift = board.shifts[shiftSlot];
            rows.push([
              dateKey,
              process,
              boardIndex + 1,
              shiftSlot.replace(/~/g, "-"),
              board.productCode || fallbackCode,
              ...(withType
                ? [formatS90dTypeSlotLabel(board.codeSlot, config) || ""]
                : []),
              shift?.okQty ?? 0,
              ...S90D_DEFECT_COLUMNS.map(({ key }) => shift?.defects?.[key] ?? 0),
            ]);
          });
        },
      );
    });
  });

  return rows;
}

export async function exportS90dManualMonthToExcel({
  store,
  monthDayKeys,
  monthKey,
  processFilter = null,
  sheetName = "S90D_Nhap",
  filePrefix = "S90D",
  config: configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
  codeSlotDisplayOrder = null,
}) {
  const XLSX = await loadXlsx();
  const config = resolveManualEntryConfig(configInput);
  const headers = buildS90dExcelHeaders(config);
  const rows = buildS90dExcelRowsFromStore(store, monthDayKeys, {
    processFilter,
    config,
    codeSlotDisplayOrder,
  });
  const processList = config.processes?.length ? config.processes : S90D_PROCESSES;
  const guideRows = [
    [`Huong dan nhap Excel ${filePrefix}`],
    ["Ngay: yyyy-MM-dd hoac dd/MM/yyyy"],
    [`Cong doan: ${processList.join(", ")}`],
    ["Bang: 1, 2, ... (neu mot ngay co nhieu bang du lieu)"],
    ...(configHasTypeColumn(config)
      ? [["Type: chi de doc, vi tri bang do cot Bang quyet dinh (giu nguyen khi nhap lai)"]]
      : []),
    [`Ca: ${S90D_SHIFT_SLOTS.map((slot) => slot.replace(/~/g, "-")).join(", ")}`],
    ["SL dat + tong cot loi = SL NG tu dong khi luu tren web"],
  ];

  const dataSheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const guideSheet = XLSX.utils.aoa_to_sheet(guideRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, dataSheet, sheetName);
  XLSX.utils.book_append_sheet(wb, guideSheet, "Huong_dan");

  const suffix = processFilter ? `_${processFilter}` : "";
  XLSX.writeFile(wb, `${filePrefix}_${monthKey}${suffix}.xlsx`);
}

export function parseS90dManualExcelRows(sheetRows, workbook, options = {}) {
  const processes = options.processes?.length ? options.processes : S90D_PROCESSES;
  if (!sheetRows?.length) return [];

  const headerRowIndex = sheetRows.findIndex((row) =>
    row.some((cell) => {
      const header = normalizeHeader(cell);
      return header === "ngay" || header === "date";
    }),
  );
  if (headerRowIndex < 0) {
    throw new Error("MISSING_HEADER");
  }

  const headerMap = buildHeaderIndexMap(sheetRows[headerRowIndex]);
  if (headerMap.dateKey < 0 || headerMap.process < 0 || headerMap.shiftSlot < 0) {
    throw new Error("MISSING_HEADER");
  }

  const parsedRows = [];
  for (let i = headerRowIndex + 1; i < sheetRows.length; i += 1) {
    const row = sheetRows[i] ?? [];
    const dateKey = parseExcelDate(row[headerMap.dateKey], workbook);
    const process = normalizeExcelProcess(row[headerMap.process], processes);
    const shiftSlot = normalizeExcelShiftSlot(row[headerMap.shiftSlot]);
    const boardIndex =
      headerMap.boardIndex >= 0
        ? Math.max(1, parseNonNegativeInt(row[headerMap.boardIndex]) || 1)
        : 1;

    if (!dateKey || !process || !shiftSlot) continue;

    const productCode =
      headerMap.productCode >= 0
        ? trimCell(row[headerMap.productCode]) || DEFAULT_PRODUCT_CODE
        : DEFAULT_PRODUCT_CODE;
    const okQty =
      headerMap.okQty >= 0 ? parseNonNegativeInt(row[headerMap.okQty]) : 0;

    const defects = Object.fromEntries(
      S90D_DEFECT_COLUMNS.map(({ key }) => {
        const col = headerMap.defects[key];
        return [key, col >= 0 ? parseNonNegativeInt(row[col]) : 0];
      }),
    );
    if (headerMap.legacyTape >= 0) {
      defects.stain += parseNonNegativeInt(row[headerMap.legacyTape]);
    }

    const hasQty =
      okQty > 0 || S90D_DEFECT_COLUMNS.some(({ key }) => defects[key] > 0);
    if (!hasQty) continue;

    parsedRows.push({
      dateKey,
      process,
      boardIndex,
      shiftSlot,
      productCode,
      okQty,
      defects,
    });
  }

  return parsedRows;
}

export async function readS90dManualExcelFile(
  file,
  { preferredSheetName = "S90D_Nhap", processes = null } = {},
) {
  const XLSX = await loadXlsx();
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName =
    workbook.SheetNames.find((name) => name === preferredSheetName) ??
    workbook.SheetNames.find((name) => name === "S90D_Nhap") ??
    workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const sheetRows = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: "",
    raw: true,
  });

  return parseS90dManualExcelRows(sheetRows, workbook, { processes });
}

export function mergeImportedRowsIntoStore(
  store,
  rows,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  let next = normalizeManualStore(store, configInput);

  rows.forEach(
    ({
      dateKey,
      process,
      boardIndex = 1,
      shiftSlot,
      productCode,
      okQty,
      defects,
    }) => {
      const day = { ...ensureDayEntry(next, dateKey, configInput) };
      const processDayEntry = ensureProcessBoardAtIndex(
        day[process],
        boardIndex,
        process,
        configInput,
      );
      const boardId = processDayEntry.boards[boardIndex - 1]?.id;
      day[process] = processDayEntry;
      next[dateKey] = day;

      next = updateManualProductCode(
        next,
        dateKey,
        process,
        productCode,
        boardId,
        configInput,
      );
      next = updateManualShiftField(
        next,
        dateKey,
        process,
        shiftSlot,
        "okQty",
        okQty,
        boardId,
        configInput,
      );
      S90D_DEFECT_COLUMNS.forEach(({ key }) => {
        next = updateManualShiftField(
          next,
          dateKey,
          process,
          shiftSlot,
          key,
          defects[key] ?? 0,
          boardId,
          configInput,
        );
      });
    },
  );

  return normalizeManualStore(next, configInput);
}
