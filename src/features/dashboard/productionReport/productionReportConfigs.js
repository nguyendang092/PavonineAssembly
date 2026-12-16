import {
  S90D_ASSEMBLY_BOARD_SPECS,
  S90D_SIZE_BOARD_SPECS,
  S90D_SUMMARY_VIEW_GROUPS,
  S95H_BOARD_SPECS,
  S95H_PROCESSES,
  S95H_SUMMARY_VIEW_GROUPS,
  R9J_BOARD_SPECS,
  R9J_CODE_SLOTS,
  R9J_PROCESSES,
  R9J_SUMMARY_VIEW_GROUPS,
} from "../s90d/lib/s90dManualEntryReportConfig";
import { S90D_PROCESSES } from "../s90d/lib/s90dDefectColumns";
import { WORKPLACE_PRODUCTION_PATHS_S90D } from "../workplace/workplaceProductionPaths";

export const S90D_PRODUCTION_REPORT_CONFIG = Object.freeze({
  id: "s90d",
  i18nPrefix: "s90dReport",
  defaultProductCode: "S90D",
  processes: S90D_PROCESSES,
  fixedBoardSpecs: S90D_ASSEMBLY_BOARD_SPECS,
  fixedBoardSpecsAllProcesses: false,
  usesFixedBoardSpecs: true,
  usesProductSubCodes: true,
  // Tab nhập liệu: bảng Type E hiển thị trên Type D (chỉ đổi thứ tự vẽ, dữ liệu giữ nguyên).
  entryCodeSlotDisplayOrder: Object.freeze(["E", "D"]),
  summaryViewGroups: S90D_SUMMARY_VIEW_GROUPS,
  summaryBoardSpecs: S90D_SIZE_BOARD_SPECS,
  firebaseRoot: WORKPLACE_PRODUCTION_PATHS_S90D.manualEntriesRoot,
  storageKey: "s90d-manual-entries-v1",
  excelSheetName: "S90D_Nhap",
  excelFilePrefix: "S90D",
});

export const S95H_PRODUCTION_REPORT_CONFIG = Object.freeze({
  id: "s95h",
  i18nPrefix: "s95hReport",
  defaultProductCode: "S95H",
  processes: S95H_PROCESSES,
  fixedBoardSpecs: S95H_BOARD_SPECS,
  fixedBoardSpecsAllProcesses: true,
  usesFixedBoardSpecs: true,
  summaryViewGroups: S95H_SUMMARY_VIEW_GROUPS,
  firebaseRoot: "s95h/manualEntries",
  storageKey: "s95h-manual-entries-v1",
  excelSheetName: "S95H_Nhap",
  excelFilePrefix: "S95H",
});

export const R9J_PRODUCTION_REPORT_CONFIG = Object.freeze({
  id: "r9j",
  i18nPrefix: "r9jReport",
  defaultProductCode: "R9J",
  processes: R9J_PROCESSES,
  // HAIRLINE → PRESS → CNC → ANODIZING → ASSEMBLY: hiệu suất nối chuỗi theo đúng thứ tự này.
  yieldChainProcesses: R9J_PROCESSES,
  processLabels: Object.freeze({ CNC: "CNC" }),
  fixedBoardSpecs: R9J_BOARD_SPECS,
  fixedBoardSpecsAllProcesses: true,
  usesFixedBoardSpecs: true,
  // Mỗi loại R9J tách hai bảng Type: TOP / BOTTOM.
  usesProductSubCodes: true,
  codeSlots: R9J_CODE_SLOTS,
  // File Excel nhập liệu R9J có cột Type (TOP / BOTTOM); S90D, S95H giữ mẫu riêng không có cột này.
  excelTypeColumn: true,
  summaryViewGroups: R9J_SUMMARY_VIEW_GROUPS,
  firebaseRoot: "r9j/manualEntries",
  storageKey: "r9j-manual-entries-v1",
  excelSheetName: "R9J_Nhap",
  excelFilePrefix: "R9J",
});
