/**
 * Nạp thư viện Excel theo yêu cầu (khi người dùng bấm Upload / Xuất Excel),
 * không nạp sẵn cùng trang: `exceljs` (~1 MB) và `@e965/xlsx` (~0.5 MB).
 *
 * - `exceljs`  — XUẤT file có định dạng (màu, viền, độ rộng cột, numFmt).
 * - `@e965/xlsx` — ĐỌC file upload (hỗ trợ cả `.xls` đời cũ) và xuất file đơn giản.
 */

let excelJsPromise = null;
let xlsxPromise = null;

/** @returns {Promise<typeof import("exceljs")>} */
export function loadExcelJS() {
  excelJsPromise ??= import("exceljs").then((mod) => mod.default ?? mod);
  return excelJsPromise;
}

/** @returns {Promise<typeof import("@e965/xlsx")>} */
export function loadXLSX() {
  xlsxPromise ??= import("@e965/xlsx");
  return xlsxPromise;
}
