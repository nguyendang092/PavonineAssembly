import { S90D_PROCESSES } from "./s90dDefectColumns";

export const DEFAULT_PRODUCT_CODE = "S90D";
const S95H_DEFAULT_PRODUCT_CODE = "S95H";
const R95D_DEFAULT_PRODUCT_CODE = "R95D";
const R9J_DEFAULT_PRODUCT_CODE = "R9J";
const R95D_CODE_SLOTS = Object.freeze(["65", "75", "85"]);
const R95D_SUMMARY_VIEW_GROUPS = Object.freeze([
  { id: "65", label: "65" },
  { id: "75", label: "75" },
  { id: "85", label: "85" },
]);
const ASSEMBLY_PROCESS = "ASSEMBLY";

export const S90D_ASSEMBLY_BOARD_SPECS = Object.freeze([
  { id: "assembly-inzi", label: "S90D INZI", productCode: "S90D INZI" },
  { id: "assembly-mxc", label: "S90D MXC", productCode: "S90D MXC" },
]);

export const S90D_SIZE_SLOTS = Object.freeze(["65", "55"]);

export const S90D_SUMMARY_VIEW_GROUPS = Object.freeze([
  { id: "65", label: "S90D65" },
  { id: "55", label: "S90D55" },
]);

export const S90D_SIZE_BOARD_SPECS = Object.freeze([
  {
    id: "s90d65",
    label: "S90D65",
    productCode: "S90D65",
    viewGroup: "65",
  },
  {
    id: "s90d55",
    label: "S90D55",
    productCode: "S90D55",
    viewGroup: "55",
  },
]);

export const S95H_SUMMARY_VIEW_GROUPS = Object.freeze([
  { id: "deco", label: "Deco" },
  { id: "chassis", label: "Chassis" },
]);

export const S95H_BOARD_SPECS = Object.freeze([
  {
    id: "s95h65-deco",
    label: "S95H65 Deco",
    productCode: "S95H65 Deco",
    viewGroup: "deco",
  },
  {
    id: "s95h65-chassis",
    label: "S95H65 Chassis",
    productCode: "S95H65 Chassis",
    viewGroup: "chassis",
  },
  {
    id: "s95h55-deco",
    label: "S95H55 Deco",
    productCode: "S95H55 Deco",
    viewGroup: "deco",
  },
  {
    id: "s95h55-chassis",
    label: "S95H55 Chassis",
    productCode: "S95H55 Chassis",
    viewGroup: "chassis",
  },
]);

export const S95H_PROCESSES = Object.freeze([
  "MC",
  "PRESS",
  "HAIRLINE",
  "ANODIZING",
  "ASSEMBLY",
]);

/** R9J: 4 loại 65 / 75 / 85 / 98, chuỗi công đoạn bắt đầu từ HAIRLINE. */
export const R9J_PROCESSES = Object.freeze([
  "HAIRLINE",
  "PRESS",
  "CNC",
  "ANODIZING",
  "ASSEMBLY",
]);

export const R9J_SUMMARY_VIEW_GROUPS = Object.freeze([
  { id: "65", label: "R9J65" },
  { id: "75", label: "R9J75" },
  { id: "85", label: "R9J85" },
  { id: "98", label: "R9J98" },
]);

export const R9J_BOARD_SPECS = Object.freeze([
  { id: "r9j65", label: "R9J65", productCode: "R9J65", viewGroup: "65" },
  { id: "r9j75", label: "R9J75", productCode: "R9J75", viewGroup: "75" },
  { id: "r9j85", label: "R9J85", productCode: "R9J85", viewGroup: "85" },
  { id: "r9j98", label: "R9J98", productCode: "R9J98", viewGroup: "98" },
]);
/** Mỗi loại R9J chia hai Type: TOP và BOTTOM (bảng riêng mỗi Type). */
export const R9J_CODE_SLOTS = Object.freeze(["TOP", "BOTTOM"]);

export function resolveProcessBoardSpecs(process, config) {
  if (shouldApplyFixedBoardSpecs(process, config)) {
    return config.fixedBoardSpecs ?? [];
  }
  return [];
}

export function resolveSpecSummaryViewGroup(spec) {
  const explicit = String(spec?.viewGroup ?? "").trim().toLowerCase();
  if (explicit && explicit !== "d" && explicit !== "e") {
    return explicit;
  }

  const id = String(spec?.id ?? "").trim().toLowerCase();
  const hay = `${spec?.id ?? ""} ${spec?.productCode ?? ""} ${spec?.label ?? ""}`
    .toLowerCase()
    .replace(/\s+/g, "");
  if (hay.includes("chassis")) return "chassis";
  if (hay.includes("deco")) return "deco";
  const r95d = hay.match(/r95d(65|75|85|55)/);
  if (r95d) return r95d[1] === "55" ? "75" : r95d[1];
  if (hay.includes("s90d55") || /(?:^|-)55-code/.test(id)) return "55";
  if (hay.includes("s90d65") || /(?:^|-)65-code/.test(id)) return "65";
  if (hay.includes("s90d") || hay.includes("inzi") || hay.includes("mxc")) {
    return "65";
  }

  const codeSlot = String(spec?.codeSlot ?? "").trim().toLowerCase();
  if (codeSlot === "55") return "75";
  if (codeSlot && codeSlot !== "d" && codeSlot !== "e") return codeSlot;
  return "";
}

export function filterSpecsBySummaryViewGroup(specs, viewGroup) {
  const group = String(viewGroup ?? "").trim().toLowerCase();
  if (!group || !Array.isArray(specs) || !specs.length) return specs ?? [];
  const filtered = specs.filter(
    (spec) => resolveSpecSummaryViewGroup(spec) === group,
  );
  return filtered.length ? filtered : specs;
}

function createManualEntryConfig({
  defaultProductCode = DEFAULT_PRODUCT_CODE,
  processes = S90D_PROCESSES,
  fixedBoardSpecs = null,
  fixedBoardSpecsAllProcesses = false,
  usesProductSubCodes = false,
  codeSlots = null,
  codeSlotLabelPrefix = "Type",
  summaryViewGroups = null,
  summaryBoardSpecs = null,
  yieldChainProcesses = null,
  excelTypeColumn = false,
} = {}) {
  return Object.freeze({
    defaultProductCode,
    processes,
    fixedBoardSpecs,
    fixedBoardSpecsAllProcesses,
    usesFixedBoardSpecs: Boolean(fixedBoardSpecs?.length),
    usesProductSubCodes,
    codeSlots,
    codeSlotLabelPrefix,
    summaryViewGroups,
    summaryBoardSpecs,
    // Có giá trị → hiệu suất nối chuỗi đúng theo thứ tự này (công đoạn đầu = gốc);
    // null → giữ cách tính cũ (chuỗi bắt đầu từ PRESS).
    yieldChainProcesses,
    // true → file Excel nhập liệu có cột "Type" (mẫu riêng của R9J: TOP / BOTTOM).
    excelTypeColumn: Boolean(excelTypeColumn),
  });
}

export const S90D_MANUAL_ENTRY_CONFIG = createManualEntryConfig({
  defaultProductCode: DEFAULT_PRODUCT_CODE,
  processes: S90D_PROCESSES,
  fixedBoardSpecs: S90D_ASSEMBLY_BOARD_SPECS,
  fixedBoardSpecsAllProcesses: false,
  usesProductSubCodes: true,
  summaryViewGroups: S90D_SUMMARY_VIEW_GROUPS,
  summaryBoardSpecs: S90D_SIZE_BOARD_SPECS,
});

export const R95D_MANUAL_ENTRY_CONFIG = createManualEntryConfig({
  defaultProductCode: R95D_DEFAULT_PRODUCT_CODE,
  processes: S90D_PROCESSES,
  fixedBoardSpecs: null,
  fixedBoardSpecsAllProcesses: false,
  usesProductSubCodes: true,
  codeSlots: R95D_CODE_SLOTS,
  codeSlotLabelPrefix: "",
  summaryViewGroups: R95D_SUMMARY_VIEW_GROUPS,
});

export const S95H_MANUAL_ENTRY_CONFIG = createManualEntryConfig({
  defaultProductCode: S95H_DEFAULT_PRODUCT_CODE,
  processes: S95H_PROCESSES,
  fixedBoardSpecs: S95H_BOARD_SPECS,
  fixedBoardSpecsAllProcesses: true,
  summaryViewGroups: S95H_SUMMARY_VIEW_GROUPS,
});

export const R9J_MANUAL_ENTRY_CONFIG = createManualEntryConfig({
  defaultProductCode: R9J_DEFAULT_PRODUCT_CODE,
  processes: R9J_PROCESSES,
  fixedBoardSpecs: R9J_BOARD_SPECS,
  fixedBoardSpecsAllProcesses: true,
  summaryViewGroups: R9J_SUMMARY_VIEW_GROUPS,
  yieldChainProcesses: R9J_PROCESSES,
  usesProductSubCodes: true,
  codeSlots: R9J_CODE_SLOTS,
  excelTypeColumn: true,
});

/**
 * Đầu vào chấp nhận ở mọi hàm nhập liệu: mã sản phẩm (`"S90D"`…) hoặc object config đã resolve.
 * @typedef {string | Readonly<Record<string, any>> | null | undefined} ManualEntryConfigInput
 */

/** @param {any} input - `ManualEntryConfigInput`: mã sản phẩm hoặc object config */
export function resolveManualEntryConfig(input) {
  if (input?.processes) {
    return createManualEntryConfig(input);
  }

  const code =
    typeof input === "string"
      ? input
      : input?.defaultProductCode ?? DEFAULT_PRODUCT_CODE;

  if (code === S95H_DEFAULT_PRODUCT_CODE) {
    return S95H_MANUAL_ENTRY_CONFIG;
  }

  if (code === R9J_DEFAULT_PRODUCT_CODE) {
    return R9J_MANUAL_ENTRY_CONFIG;
  }

  if (code === R95D_DEFAULT_PRODUCT_CODE || code === "R95H") {
    return R95D_MANUAL_ENTRY_CONFIG;
  }

  return S90D_MANUAL_ENTRY_CONFIG;
}

export function manualEntryConfigFromReportConfig(reportConfig = {}) {
  return createManualEntryConfig({
    defaultProductCode:
      reportConfig.defaultProductCode ?? DEFAULT_PRODUCT_CODE,
    processes: reportConfig.processes ?? S90D_PROCESSES,
    fixedBoardSpecs: reportConfig.fixedBoardSpecs ?? null,
    fixedBoardSpecsAllProcesses:
      reportConfig.fixedBoardSpecsAllProcesses ?? false,
    usesProductSubCodes: reportConfig.usesProductSubCodes ?? false,
    codeSlots: reportConfig.codeSlots ?? null,
    codeSlotLabelPrefix: reportConfig.codeSlotLabelPrefix ?? "Type",
    summaryViewGroups: reportConfig.summaryViewGroups ?? null,
    summaryBoardSpecs: reportConfig.summaryBoardSpecs ?? null,
    yieldChainProcesses: reportConfig.yieldChainProcesses ?? null,
    excelTypeColumn: reportConfig.excelTypeColumn ?? false,
  });
}

export function shouldApplyFixedBoardSpecs(process, config) {
  if (!config?.fixedBoardSpecs?.length) return false;
  if (config.fixedBoardSpecsAllProcesses) return true;
  return process === ASSEMBLY_PROCESS;
}
