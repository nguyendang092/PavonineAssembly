import {
  S90D_DEFECT_COLUMNS,
  createEmptyDefectCounts,
  sumDefectCounts,
} from "./s90dDefectColumns";
import {
  inferCodeSlotFromBoardId,
  isTrackedCodeSlot,
} from "./s90dEntryBoardSpecs";
import { formatS90dDailyDateLabel } from "./s90dDateUtils";
import { DEFAULT_PRODUCT_CODE } from "./s90dManualEntries";
import {
  resolveManualEntryConfig,
  resolveSpecSummaryViewGroup,
} from "./s90dManualEntryReportConfig";
import {
  collectDefectImageLists,
  createEmptyDefectImageLists,
} from "./s90dDefectImages";
import {
  applyS90dProcessYieldMetrics,
  applyS90dReportYieldMetrics,
} from "./s90dCumulativeYield";
import {
  applyBrokenChainBoardYieldInvalidation,
  applyBrokenChainYieldInvalidation,
  isS90dProcessChainComplete,
  normalizeProductCode,
} from "./s90dProcessChain";

import {
  yieldPctOrZero,
  pctOrZero,
  resolveProductCodeFromDayEntry,
  emptyGrandProcessRow,
  buildProcessShiftSummaryFromManual,
  buildDisplayBoardRowsFromAggregate,
  buildProcessDayAggregateSummaryFromManual,
  resolveOutputProcessRow,
  resolveFinalProcessRow,
  buildDailyTotalRow,
  buildDailyPercentRow,
  getConfigCacheKey,
} from "./s90dSummaryRowBuilders";
import {
  buildProductScopedDailySummary,
  buildViewGroupScopedDailySummary,
  buildCodeSlotScopedDailySummary,
  buildProductScopedMonthDailySummaries,
  buildViewGroupScopedMonthDailySummaries,
  buildCodeSlotScopedMonthDailySummaries,
} from "./buildS90dScopedSummaries";
/** @typedef {import("./s90dManualEntryReportConfig.js").ManualEntryConfigInput} ConfigInput */

export function buildDailySummaryFromManual({
  dayEntry,
  dateKey,
  defaultProductCode = DEFAULT_PRODUCT_CODE,
  manualEntryConfig,
}) {
  const config = resolveManualEntryConfig(
    manualEntryConfig ?? defaultProductCode,
  );
  const productCode = resolveProductCodeFromDayEntry(dayEntry, config);
  const processDetails = config.processes.map((process) => {
    const aggregate = buildProcessDayAggregateSummaryFromManual({
      dayEntry,
      process,
      dateLabel: formatS90dDailyDateLabel(dateKey),
      manualEntryConfig: config,
    });

    const boardRows = buildDisplayBoardRowsFromAggregate(
      aggregate,
      process,
      config,
    );

    return {
      process,
      processRow: aggregate.processRow,
      boardRows,
      boardCount: boardRows.length || aggregate.boards.length,
    };
  });

  const processRows = processDetails.map((detail) => detail.processRow);

  applyS90dReportYieldMetrics(
    {
      processDetails,
      processRows,
      processes: config.processes,
      usesProductSubCodes: config.usesProductSubCodes,
      fixedBoardSpecsAllProcesses: config.fixedBoardSpecsAllProcesses,
      fixedBoardSpecs: config.fixedBoardSpecs,
      codeSlots: config.codeSlots,
      yieldChainProcesses: config.yieldChainProcesses,
    },
    { emptyAsNull: true },
  );

  if (config.fixedBoardSpecsAllProcesses) {
    applyBrokenChainYieldInvalidation(processRows, config.processes);
    applyBrokenChainBoardYieldInvalidation(processDetails, config.processes);
  }

  const outputProcess = config.processes[config.processes.length - 1];
  const totalRow = buildDailyTotalRow(processRows, {
    outputProcessOnly: false,
    outputProcess,
    processes: config.processes,
  });
  const percentRow = buildDailyPercentRow(totalRow);

  return {
    dateKey,
    dateLabel: formatS90dDailyDateLabel(dateKey),
    productCode,
    processRows,
    processDetails,
    totalRow,
    percentRow,
    hasData: processRows.some((row) => row.totalQty > 0),
  };
}

/* ------------------------------------------------------------------ */
/* Cache theo NỘI DUNG từng ngày                                        */
/*                                                                      */
/* Tính một tháng đầy đủ tốn ~0,4 s (máy tính) và chạy lại mỗi lần store  */
/* đổi, dù chỉ sửa một ô. `normalizeManualStore` lại tạo object mới cho    */
/* mọi ngày nên không thể cache theo tham chiếu → khóa theo nội dung      */
/* (JSON của ngày) + nội dung config. Ngày không đổi trả về CÙNG object    */
/* nên các `memo` phía UI bỏ qua được việc render lại.                    */
/* LƯU Ý: kết quả được dùng chung giữa các lần gọi → coi là BẤT BIẾN.      */
/* ------------------------------------------------------------------ */
const MAX_CACHED_CONFIGS = 8;
const MAX_CACHED_DAYS_PER_CONFIG = 100;
const dailySummaryCaches = new Map(); // configKey -> Map(dateKey -> {signature, summary})
function getDailySummaryCache(configKey) {
  let cache = dailySummaryCaches.get(configKey);
  if (cache) {
    // LRU: đưa lên cuối
    dailySummaryCaches.delete(configKey);
    dailySummaryCaches.set(configKey, cache);
    return cache;
  }
  cache = new Map();
  dailySummaryCaches.set(configKey, cache);
  while (dailySummaryCaches.size > MAX_CACHED_CONFIGS) {
    dailySummaryCaches.delete(dailySummaryCaches.keys().next().value);
  }
  return cache;
}

/** Chỉ dùng cho test / khi cần ép tính lại toàn bộ. */
export function clearDailySummaryCache() {
  dailySummaryCaches.clear();
}

export function buildMonthDailySummariesFromManual({
  store,
  dateKeys,
  defaultProductCode = DEFAULT_PRODUCT_CODE,
  manualEntryConfig,
}) {
  const input = manualEntryConfig ?? defaultProductCode;
  const config = resolveManualEntryConfig(input);
  const cache = getDailySummaryCache(getConfigCacheKey(input, config));

  const summaries = dateKeys.map((dateKey) => {
    const dayEntry = store[dateKey];
    const signature = dayEntry ? JSON.stringify(dayEntry) : "";
    const hit = cache.get(dateKey);
    if (hit && hit.signature === signature) return hit.summary;

    const summary = buildDailySummaryFromManual({
      dayEntry,
      dateKey,
      defaultProductCode: config.defaultProductCode,
      manualEntryConfig: config,
    });
    cache.delete(dateKey);
    cache.set(dateKey, { signature, summary });
    return summary;
  });

  while (cache.size > MAX_CACHED_DAYS_PER_CONFIG) {
    cache.delete(cache.keys().next().value);
  }
  return summaries;
}

export function buildProductScopedGrandTotalSummary(
  monthDailySummaries,
  productCode,
  manualEntryConfig,
  defaultProductCode = DEFAULT_PRODUCT_CODE,
) {
  const config = resolveManualEntryConfig(
    manualEntryConfig ?? defaultProductCode,
  );
  const scopedDailies = buildProductScopedMonthDailySummaries(
    monthDailySummaries,
    productCode,
    config,
  );

  return buildGrandTotalSummaryFromManual(
    scopedDailies,
    normalizeProductCode(productCode),
    config,
  );
}

function buildGrandTotalRow(
  processRows,
  {
    outputProcessOnly = false,
    outputProcess = null,
    processes = /** @type {readonly string[]} */ ([]),
  } = {},
) {
  const total = {
    process: "TOTAL",
    classification: "TOTAL",
    isTotal: true,
    totalQty: 0,
    okQty: 0,
    yieldPct: 0,
    cumulativeYieldPct: 0,
    ngQty: 0,
    ngRatePct: 0,
    defects: createEmptyDefectCounts(),
    defectTotal: 0,
    defectImages: createEmptyDefectImageLists(),
  };

  processRows.forEach((row) => {
    S90D_DEFECT_COLUMNS.forEach(({ key }) => {
      total.defects[key] += row.defects[key] ?? 0;
    });
  });

  if (outputProcessOnly) {
    const outputRow = resolveOutputProcessRow(processRows, outputProcess);
    const chainComplete = isS90dProcessChainComplete(processRows, processes);
    if (outputRow) {
      total.totalQty = outputRow.totalQty;
      total.okQty = outputRow.okQty;
      total.ngQty = outputRow.ngQty;
      total.yieldPct = chainComplete ? (outputRow.yieldPct ?? 0) : null;
      total.cumulativeYieldPct = chainComplete
        ? (outputRow.cumulativeYieldPct ?? 0)
        : null;
      total.ngRatePct = chainComplete ? (outputRow.ngRatePct ?? 0) : null;
    }
  } else {
    processRows.forEach((row) => {
      total.totalQty += row.totalQty;
      total.okQty += row.okQty;
      total.ngQty += row.ngQty;
    });

    const finalProcessRow = resolveFinalProcessRow(
      processRows,
      outputProcess,
      processes,
    );
    total.yieldPct = total.totalQty
      ? yieldPctOrZero(total.okQty, total.totalQty)
      : null;
    total.cumulativeYieldPct = finalProcessRow?.cumulativeYieldPct ?? 0;
    total.ngRatePct = pctOrZero(total.ngQty, total.totalQty);
  }

  total.defectTotal = sumDefectCounts(total.defects);
  total.defectImages = collectDefectImageLists(processRows);
  return total;
}

function buildGrandPercentRow(totalRow) {
  const defects = createEmptyDefectCounts();
  S90D_DEFECT_COLUMNS.forEach(({ key }) => {
    defects[key] = pctOrZero(totalRow.defects[key] ?? 0, totalRow.totalQty);
  });

  return {
    process: "PERCENT",
    classification: "",
    isPercent: true,
    totalQty: 0,
    okQty: 0,
    yieldPct: 0,
    cumulativeYieldPct: 0,
    ngQty: 0,
    ngRatePct: 0,
    defects,
    defectTotal: pctOrZero(totalRow.defectTotal, totalRow.totalQty),
  };
}

function mergeGrandBoardRowAggregate(target, source) {
  target.totalQty += source.totalQty ?? 0;
  target.okQty += source.okQty ?? 0;
  target.ngQty += source.ngQty ?? 0;
  S90D_DEFECT_COLUMNS.forEach(({ key }) => {
    target.defects[key] += source.defects?.[key] ?? 0;
  });
  if (source.hasData) target.hasData = true;
}

function finalizeGrandBoardRowAggregate(row) {
  row.yieldPct = row.totalQty ? yieldPctOrZero(row.okQty, row.totalQty) : null;
  row.ngRatePct = row.totalQty ? pctOrZero(row.ngQty, row.totalQty) : null;
  row.defectTotal = sumDefectCounts(row.defects);
  return row;
}

function buildGrandProcessDetailsFromManual(
  dailySummaries,
  processRows,
  manualEntryConfig = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  const config = resolveManualEntryConfig(manualEntryConfig);
  const processRowByProcess = Object.fromEntries(
    processRows.map((row) => [row.process, row]),
  );

  return config.processes.map((process) => {
    const boardMap = new Map();

    dailySummaries.forEach((daily) => {
      const detail = daily.processDetails?.find(
        (item) => item.process === process,
      );
      if (!detail?.boardRows?.length) return;

      detail.boardRows.forEach((boardRow) => {
        const key = String(
          boardRow.boardId ?? boardRow.productCode ?? "",
        ).trim();
        if (!key) return;

        if (!boardMap.has(key)) {
          boardMap.set(key, {
            boardId: boardRow.boardId ?? key,
            parentBoardId: boardRow.parentBoardId ?? boardRow.boardId ?? key,
            label: boardRow.label ?? boardRow.productCode ?? key,
            productCode: boardRow.productCode ?? key,
            codeSlot: isTrackedCodeSlot(boardRow.codeSlot, config)
              ? boardRow.codeSlot
              : inferCodeSlotFromBoardId(boardRow.boardId ?? key, config),
            viewGroup:
              boardRow.viewGroup ??
              resolveSpecSummaryViewGroup(boardRow) ??
              null,
            totalQty: 0,
            okQty: 0,
            ngQty: 0,
            yieldPct: 0,
            ngRatePct: 0,
            defects: createEmptyDefectCounts(),
            defectTotal: 0,
            hasData: false,
          });
        }

        mergeGrandBoardRowAggregate(boardMap.get(key), boardRow);
      });
    });

    const boardRows = [...boardMap.values()].map(
      finalizeGrandBoardRowAggregate,
    );

    return {
      process,
      processRow: processRowByProcess[process] ?? emptyGrandProcessRow(process),
      boardRows,
      boardCount: boardRows.length || 1,
    };
  });
}

export function buildGrandTotalSummaryFromManual(
  dailySummaries,
  defaultProductCode = DEFAULT_PRODUCT_CODE,
  manualEntryConfig,
) {
  const config = resolveManualEntryConfig(
    manualEntryConfig ?? defaultProductCode,
  );
  const byProcess = Object.fromEntries(
    config.processes.map((process) => [process, emptyGrandProcessRow(process)]),
  );

  dailySummaries.forEach((daily) => {
    daily.processRows.forEach((row) => {
      const target = byProcess[row.process];
      target.totalQty += row.totalQty;
      target.okQty += row.okQty;
      target.ngQty += row.ngQty;
      S90D_DEFECT_COLUMNS.forEach(({ key }) => {
        target.defects[key] += row.defects[key] ?? 0;
        row.defectImages?.[key]?.forEach((url) => {
          if (url && !target.defectImages[key].includes(url)) {
            target.defectImages[key].push(url);
          }
        });
      });
    });
  });

  const processRows = config.processes.map((process) => {
    const row = byProcess[process];
    row.yieldPct = row.totalQty
      ? yieldPctOrZero(row.okQty, row.totalQty)
      : null;
    row.ngRatePct = row.totalQty ? pctOrZero(row.ngQty, row.totalQty) : null;
    row.defectTotal = sumDefectCounts(row.defects);
    return row;
  });

  const processDetails = buildGrandProcessDetailsFromManual(
    dailySummaries,
    processRows,
    config,
  );

  // Tab Tổng: tỷ lệ đạt / tỷ lệ đạt thẳng tính từ SL gom theo công đoạn (không trung bình Code D/E hay mã hàng).
  // Báo cáo có chuỗi riêng (R9J: HAIRLINE → PRESS → CNC → ANODIZING → ASSEMBLY) phải truyền vào,
  // không thì rơi về chuỗi S90D (không có CNC) và ô tỷ lệ đạt thẳng bị trống.
  applyS90dProcessYieldMetrics(processRows, {
    emptyAsNull: true,
    chainProcesses: config.yieldChainProcesses ?? undefined,
  });

  if (config.fixedBoardSpecsAllProcesses) {
    applyBrokenChainYieldInvalidation(processRows, config.processes);
    applyBrokenChainBoardYieldInvalidation(processDetails, config.processes);
  }

  const outputProcess = config.processes[config.processes.length - 1];
  const totalRow = buildGrandTotalRow(processRows, {
    outputProcessOnly: false,
    outputProcess,
    processes: config.processes,
  });
  const percentRow = buildGrandPercentRow(totalRow);
  const productCode =
    dailySummaries.find((daily) => daily.productCode)?.productCode ??
    config.defaultProductCode;

  return {
    productCode,
    processRows,
    processDetails,
    totalRow,
    percentRow,
    hasData: processRows.some((row) => row.totalQty > 0),
  };
}

export { buildProcessShiftSummaryFromManual };
export {
  buildProductScopedDailySummary,
  buildViewGroupScopedDailySummary,
  buildCodeSlotScopedDailySummary,
  buildProductScopedMonthDailySummaries,
  buildViewGroupScopedMonthDailySummaries,
  buildCodeSlotScopedMonthDailySummaries,
};
