/**
 * Bản tóm tắt ngày/tháng lọc theo mã sản phẩm, nhóm xem, hoặc ô mã (có cache theo object ngày).
 * Tách từ buildS90dFromManual.js — vẫn được export lại từ đó.
 */
import { createEmptyDefectCounts, sumDefectCounts } from "./s90dDefectColumns";
import { formatCodeSlotProductCode } from "./s90dEntryBoardSpecs";
import {
  resolveManualEntryConfig,
  resolveSpecSummaryViewGroup,
} from "./s90dManualEntryReportConfig";
import { createEmptyDefectImageLists } from "./s90dDefectImages";
import { applyS90dReportYieldMetrics } from "./s90dCumulativeYield";
import {
  applyBrokenChainBoardYieldInvalidation,
  applyBrokenChainYieldInvalidation,
  findMergedBoardRowForProduct,
  normalizeProductCode,
} from "./s90dProcessChain";

import {
  emptyGrandProcessRow,
  mergeBoardRowsToProcessRow,
  buildDailyTotalRow,
  buildDailyPercentRow,
  getConfigCacheKey,
} from "./s90dSummaryRowBuilders";
/** @typedef {import("./s90dManualEntryReportConfig.js").ManualEntryConfigInput} ConfigInput */

/* Cache bản tóm tắt đã lọc theo mã/loại: gắn vào chính object tóm tắt ngày
 * (WeakMap) nên tự giải phóng khi ngày đó được tính lại. */
const scopedSummaryCache = new WeakMap(); // dailySummary -> Map(scopeKey -> result)

function memoizeScopedDaily(dailySummary, scopeKey, compute) {
  let byScope = scopedSummaryCache.get(dailySummary);
  if (!byScope) {
    byScope = new Map();
    scopedSummaryCache.set(dailySummary, byScope);
  }
  if (byScope.has(scopeKey)) return byScope.get(scopeKey);
  const value = compute();
  byScope.set(scopeKey, value);
  return value;
}

function boardRowToProcessRow(process, boardRow) {
  if (!boardRow) return emptyGrandProcessRow(process);

  return {
    process,
    classification: process,
    totalQty: boardRow.totalQty ?? 0,
    okQty: boardRow.okQty ?? 0,
    ngQty: boardRow.ngQty ?? 0,
    yieldPct: boardRow.yieldPct ?? null,
    cumulativeYieldPct: boardRow.cumulativeYieldPct ?? null,
    ngRatePct: boardRow.ngRatePct ?? null,
    defects: {
      ...createEmptyDefectCounts(),
      ...(boardRow.defects ?? {}),
    },
    defectTotal:
      boardRow.defectTotal ?? sumDefectCounts(boardRow.defects ?? {}),
    defectImages: boardRow.defectImages ?? createEmptyDefectImageLists(),
  };
}

/** Lọc báo cáo ngày theo một mã hàng (vd. R9J65 / R9J75 / R9J85). */
function buildProductScopedDailySummaryUncached(
  dailySummary,
  productCode,
  manualEntryConfig,
) {
  if (!dailySummary || !productCode) return dailySummary;

  const config = resolveManualEntryConfig(manualEntryConfig);
  const codeKey = normalizeProductCode(productCode);
  const processes = config.processes;

  const processDetails = processes.map((process) => {
    const detail = dailySummary.processDetails?.find(
      (item) => item.process === process,
    );
    const boardRow = findMergedBoardRowForProduct(detail, codeKey);

    return {
      process,
      processRow: boardRowToProcessRow(process, boardRow),
      boardRows: [],
      boardCount: boardRow ? 1 : 0,
    };
  });

  const processRows = processDetails.map((detail) => detail.processRow);

  applyS90dReportYieldMetrics(
    {
      processDetails,
      processRows,
      processes,
      usesProductSubCodes: config.usesProductSubCodes,
      fixedBoardSpecsAllProcesses: config.fixedBoardSpecsAllProcesses,
      fixedBoardSpecs: config.fixedBoardSpecs,
      codeSlots: config.codeSlots,
      yieldChainProcesses: config.yieldChainProcesses,
    },
    { emptyAsNull: true },
  );

  if (config.fixedBoardSpecsAllProcesses) {
    applyBrokenChainYieldInvalidation(processRows, processes);
    applyBrokenChainBoardYieldInvalidation(processDetails, processes);
  }

  const outputProcess = processes[processes.length - 1];
  const totalRow = buildDailyTotalRow(processRows, {
    outputProcessOnly: false,
    outputProcess,
    processes: config.processes,
  });
  const percentRow = buildDailyPercentRow(totalRow);

  return {
    ...dailySummary,
    productCode: codeKey,
    processRows,
    processDetails,
    totalRow,
    percentRow,
    hasData: processRows.some((row) => row.totalQty > 0),
  };
}

/** Lọc báo cáo ngày theo một mã (có cache theo từng ngày). */
export function buildProductScopedDailySummary(
  dailySummary,
  productCode,
  manualEntryConfig,
) {
  if (!dailySummary || !productCode) return dailySummary;
  const input = manualEntryConfig;
  const config = resolveManualEntryConfig(input);
  return memoizeScopedDaily(
    dailySummary,
    `product|${normalizeProductCode(productCode)}|${getConfigCacheKey(input, config)}`,
    () =>
      buildProductScopedDailySummaryUncached(dailySummary, productCode, config),
  );
}

export function buildViewGroupScopedDailySummary(
  dailySummary,
  viewGroup,
  manualEntryConfig,
) {
  if (!dailySummary || !viewGroup) return dailySummary;
  const input = manualEntryConfig;
  const config = resolveManualEntryConfig(input);
  return memoizeScopedDaily(
    dailySummary,
    `group|${String(viewGroup).trim().toLowerCase()}|${getConfigCacheKey(input, config)}`,
    () =>
      buildViewGroupScopedDailySummaryUncached(dailySummary, viewGroup, config),
  );
}

export function buildCodeSlotScopedDailySummary(
  dailySummary,
  codeSlot,
  manualEntryConfig,
) {
  if (!dailySummary || !codeSlot) return dailySummary;
  const input = manualEntryConfig;
  const config = resolveManualEntryConfig(input);
  return memoizeScopedDaily(
    dailySummary,
    `slot|${String(codeSlot).trim()}|${getConfigCacheKey(input, config)}`,
    () =>
      buildCodeSlotScopedDailySummaryUncached(dailySummary, codeSlot, config),
  );
}

export function buildProductScopedMonthDailySummaries(
  monthDailySummaries,
  productCode,
  manualEntryConfig,
) {
  return (monthDailySummaries ?? []).map((daily) =>
    buildProductScopedDailySummary(daily, productCode, manualEntryConfig),
  );
}

function buildViewGroupScopedDailySummaryUncached(
  dailySummary,
  viewGroup,
  manualEntryConfig,
) {
  if (!dailySummary || !viewGroup) return dailySummary;

  const config = resolveManualEntryConfig(manualEntryConfig);
  const group = String(viewGroup).trim().toLowerCase();
  const displayProductCode =
    config.summaryBoardSpecs?.find((spec) => spec.viewGroup === group)
      ?.productCode ??
    `${config.defaultProductCode}${group}`.replace(/\s+/g, "");
  const processes = config.processes;

  const processDetails = processes.map((process) => {
    const detail = dailySummary.processDetails?.find(
      (item) => item.process === process,
    );
    // Sao chép nông từng dòng board: bước tính hiệu suất bên dưới ghi đè
    // stepYieldPct/yieldPct… lên chính các dòng này, không được đụng vào bản gốc
    // (bản gốc được cache và dùng chung giữa các lần tính).
    const boardRows = (detail?.boardRows ?? [])
      .filter((row) => resolveSpecSummaryViewGroup(row) === group)
      .map((row) => ({ ...row }));
    const processRow = {
      ...mergeBoardRowsToProcessRow(process, boardRows),
      productCode: displayProductCode,
    };

    return {
      process,
      processRow,
      boardRows,
      boardCount: boardRows.length,
    };
  });

  const processRows = processDetails.map((detail) => detail.processRow);

  applyS90dReportYieldMetrics(
    {
      processDetails,
      processRows,
      processes,
      usesProductSubCodes: config.usesProductSubCodes,
      fixedBoardSpecsAllProcesses: config.fixedBoardSpecsAllProcesses,
      fixedBoardSpecs: config.fixedBoardSpecs,
      codeSlots: config.codeSlots,
      yieldChainProcesses: config.yieldChainProcesses,
    },
    { emptyAsNull: true },
  );

  const outputProcess = processes[processes.length - 1];
  const totalRow = buildDailyTotalRow(processRows, {
    outputProcessOnly: false,
    outputProcess,
    processes: config.processes,
  });
  const percentRow = buildDailyPercentRow(totalRow);

  return {
    ...dailySummary,
    productCode: displayProductCode,
    processRows,
    processDetails,
    totalRow: { ...totalRow, productCode: displayProductCode },
    percentRow,
    hasData: processRows.some((row) => row.totalQty > 0),
  };
}

export function buildViewGroupScopedMonthDailySummaries(
  monthDailySummaries,
  viewGroup,
  manualEntryConfig,
) {
  return (monthDailySummaries ?? []).map((daily) =>
    buildViewGroupScopedDailySummary(daily, viewGroup, manualEntryConfig),
  );
}

function findBoardRowForCodeSlot(detail, codeSlot) {
  const slot = String(codeSlot ?? "").trim();
  if (!slot || !detail?.boardRows?.length) return null;
  return (
    detail.boardRows.find(
      (row) => String(row.codeSlot ?? "").trim() === slot,
    ) ??
    detail.boardRows.find((row) => String(row.label ?? "").trim() === slot) ??
    null
  );
}

/** Lọc báo cáo ngày theo một type (vd. R95D 65 / 75 / 85). */
function buildCodeSlotScopedDailySummaryUncached(
  dailySummary,
  codeSlot,
  manualEntryConfig,
) {
  if (!dailySummary || !codeSlot) return dailySummary;

  const config = resolveManualEntryConfig(manualEntryConfig);
  const slot = String(codeSlot).trim();
  const displayProductCode = formatCodeSlotProductCode(
    config.defaultProductCode,
    slot,
  );
  const processes = config.processes;

  const processDetails = processes.map((process) => {
    const detail = dailySummary.processDetails?.find(
      (item) => item.process === process,
    );
    const boardRow = findBoardRowForCodeSlot(detail, slot);
    const processRow = {
      ...boardRowToProcessRow(process, boardRow),
      productCode: displayProductCode,
    };

    return {
      process,
      processRow,
      boardRows: boardRow
        ? [
            {
              ...boardRow,
              productCode: displayProductCode,
              label: displayProductCode,
            },
          ]
        : [],
      boardCount: boardRow ? 1 : 0,
    };
  });

  const processRows = processDetails.map((detail) => detail.processRow);

  applyS90dReportYieldMetrics(
    {
      processDetails,
      processRows,
      processes,
      usesProductSubCodes: true,
      fixedBoardSpecsAllProcesses: false,
      fixedBoardSpecs: [],
      codeSlots: [slot],
      yieldChainProcesses: config.yieldChainProcesses,
    },
    { emptyAsNull: true },
  );

  const outputProcess = processes[processes.length - 1];
  const totalRow = buildDailyTotalRow(processRows, {
    outputProcessOnly: false,
    outputProcess,
    processes: config.processes,
  });
  const percentRow = buildDailyPercentRow(totalRow);

  return {
    ...dailySummary,
    productCode: displayProductCode,
    processRows,
    processDetails,
    totalRow: { ...totalRow, productCode: displayProductCode },
    percentRow,
    hasData: processRows.some((row) => row.totalQty > 0),
  };
}

export function buildCodeSlotScopedMonthDailySummaries(
  monthDailySummaries,
  codeSlot,
  manualEntryConfig,
) {
  return (monthDailySummaries ?? []).map((daily) =>
    buildCodeSlotScopedDailySummary(daily, codeSlot, manualEntryConfig),
  );
}
