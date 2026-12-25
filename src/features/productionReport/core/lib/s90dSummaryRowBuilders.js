/**
 * Hàm dựng dòng dùng chung cho báo cáo sản lượng (ca, ngày, %, gộp bảng) + khoá cache theo config.
 * Tách từ buildS90dFromManual.js.
 */
import {
  S90D_DEFECT_COLUMNS,
  createEmptyDefectCounts,
  normalizeDefectCounts,
  sumDefectCounts,
} from "./s90dDefectColumns";
import {
  inferCodeSlotFromBoardId,
  isTrackedCodeSlot,
  shouldShowProductBoardRows,
} from "./s90dEntryBoardSpecs";
import {
  DEFAULT_PRODUCT_CODE,
  resolveProcessBoards,
} from "./s90dManualEntries";
import {
  resolveManualEntryConfig,
  resolveSpecSummaryViewGroup,
} from "./s90dManualEntryReportConfig";
import {
  collectDefectImageLists,
  createEmptyDefectImageLists,
  normalizeDefectImageUrls,
} from "./s90dDefectImages";
import { roundYieldPct } from "./s90dCumulativeYield";
import { isS90dProcessChainComplete } from "./s90dProcessChain";
import { S90D_SHIFT_SLOTS } from "./s90dShiftSlots";

/** @typedef {import("./s90dManualEntryReportConfig.js").ManualEntryConfigInput} ConfigInput */

export function pct(numerator, denominator) {
  if (!denominator) return null;
  return Math.round((numerator / denominator) * 1000) / 10;
}

export function yieldPctFromQty(numerator, denominator) {
  if (!denominator) return null;
  return roundYieldPct((numerator / denominator) * 100);
}

export function yieldPctOrZero(numerator, denominator) {
  if (!denominator) return 0;
  return roundYieldPct((numerator / denominator) * 100) ?? 0;
}

export function pctOrZero(numerator, denominator) {
  if (!denominator) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

export function resolveProductCodeFromDayEntry(
  dayEntry,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  const config = resolveManualEntryConfig(configInput);
  let placeholder = "";

  for (const process of config.processes) {
    for (const board of resolveProcessBoards(
      dayEntry?.[process],
      process,
      config,
    )) {
      const code = String(board?.productCode ?? "").trim();
      if (!code) continue;
      if (
        config.fixedBoardSpecsAllProcesses ||
        code !== config.defaultProductCode ||
        config.defaultProductCode === DEFAULT_PRODUCT_CODE
      ) {
        if (config.fixedBoardSpecsAllProcesses) {
          return config.defaultProductCode;
        }
        return code;
      }
      placeholder = code;
    }
  }

  return config.defaultProductCode || placeholder || DEFAULT_PRODUCT_CODE;
}

export function emptyGrandProcessRow(process) {
  return {
    process,
    classification: process,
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
}

export function buildShiftRow(
  shiftSlot,
  process,
  productCode,
  shiftEntry,
  { codeSlot = null } = {},
) {
  const okQty = shiftEntry.okQty ?? 0;
  const defects = normalizeDefectCounts(shiftEntry.defects);
  const ngQty = sumDefectCounts(defects);
  const totalQty = okQty + ngQty;
  const defectImages = normalizeDefectImageUrls(shiftEntry.defectImages);

  return {
    shiftSlot,
    process,
    classification: process,
    productCode,
    codeSlot,
    totalQty,
    okQty,
    yieldPct: yieldPctFromQty(okQty, totalQty),
    ngQty,
    ngRatePct: pct(ngQty, totalQty),
    defects,
    defectTotal: sumDefectCounts(defects),
    defectImages,
  };
}

export function buildShiftTotalRow(process, productCode, shiftRows) {
  const total = {
    shiftSlot: "TOTAL",
    process,
    classification: process,
    productCode,
    isTotal: true,
    totalQty: 0,
    okQty: 0,
    yieldPct: null,
    ngQty: 0,
    ngRatePct: null,
    defects: createEmptyDefectCounts(),
    defectTotal: 0,
    defectImages: createEmptyDefectImageLists(),
  };

  shiftRows.forEach((row) => {
    total.totalQty += row.totalQty;
    total.okQty += row.okQty;
    total.ngQty += row.ngQty;
    S90D_DEFECT_COLUMNS.forEach(({ key }) => {
      total.defects[key] += row.defects[key] ?? 0;
    });
  });

  total.yieldPct = yieldPctFromQty(total.okQty, total.totalQty);
  total.ngRatePct = pct(total.ngQty, total.totalQty);
  total.defectTotal = sumDefectCounts(total.defects);
  total.defectImages = collectDefectImageLists(shiftRows);
  return total;
}

export function buildShiftPercentRow(totalRow) {
  const defects = createEmptyDefectCounts();
  S90D_DEFECT_COLUMNS.forEach(({ key }) => {
    defects[key] = pctOrZero(totalRow.defects[key] ?? 0, totalRow.totalQty);
  });

  return {
    shiftSlot: "PERCENT",
    process: totalRow.process,
    classification: "",
    productCode: "",
    isPercent: true,
    totalQty: 0,
    okQty: 0,
    yieldPct: null,
    ngQty: 0,
    ngRatePct: null,
    defects,
    defectTotal: pctOrZero(totalRow.defectTotal, totalRow.totalQty),
  };
}

/**
 * @param {{ dayEntry?: any, process: string, boardEntry?: any, dateLabel?: string }} params
 */
export function buildProcessShiftSummaryFromManual({
  dayEntry,
  process,
  boardEntry,
  dateLabel = "TOTAL",
}) {
  const entry = boardEntry ??
    resolveProcessBoards(dayEntry?.[process])[0] ?? {
      productCode: DEFAULT_PRODUCT_CODE,
      shifts: {},
    };
  const productCode = entry?.productCode || DEFAULT_PRODUCT_CODE;
  const codeSlot = isTrackedCodeSlot(entry?.codeSlot)
    ? entry.codeSlot
    : inferCodeSlotFromBoardId(entry?.id);
  const shiftRows = S90D_SHIFT_SLOTS.map((slot) =>
    buildShiftRow(
      slot,
      process,
      productCode,
      entry?.shifts?.[slot] ?? { okQty: 0, ngQty: 0, defects: {} },
      { codeSlot },
    ),
  );
  const totalRow = buildShiftTotalRow(process, productCode, shiftRows);
  const percentRow = buildShiftPercentRow(totalRow);

  return {
    process,
    dateLabel,
    codeSlot,
    viewGroup: entry?.viewGroup ?? resolveSpecSummaryViewGroup(entry) ?? null,
    shiftRows,
    totalRow,
    percentRow,
    hasData: shiftRows.some((row) => row.totalQty > 0),
  };
}

export function mergeProcessBoardSummariesToProcessRow(summaries, process) {
  const merged = {
    process,
    classification: process,
    totalQty: 0,
    okQty: 0,
    yieldPct: 0,
    cumulativeYieldPct: null,
    ngQty: 0,
    ngRatePct: 0,
    defects: createEmptyDefectCounts(),
    defectTotal: 0,
    defectImages: createEmptyDefectImageLists(),
  };

  summaries.forEach((summary) => {
    const total = summary.totalRow;
    merged.totalQty += total.totalQty;
    merged.okQty += total.okQty;
    merged.ngQty += total.ngQty;
    S90D_DEFECT_COLUMNS.forEach(({ key }) => {
      merged.defects[key] += total.defects[key] ?? 0;
    });
    S90D_DEFECT_COLUMNS.forEach(({ key }) => {
      const urls = total.defectImages?.[key] ?? [];
      urls.forEach((url) => {
        if (url && !merged.defectImages[key].includes(url)) {
          merged.defectImages[key].push(url);
        }
      });
    });
  });

  merged.yieldPct = merged.totalQty
    ? yieldPctOrZero(merged.okQty, merged.totalQty)
    : null;
  merged.ngRatePct = merged.totalQty
    ? pctOrZero(merged.ngQty, merged.totalQty)
    : null;
  merged.defectTotal = sumDefectCounts(merged.defects);
  return merged;
}

export function mergeBoardRowsToProcessRow(process, boardRows) {
  return mergeProcessBoardSummariesToProcessRow(
    (boardRows ?? []).map((row) => ({
      totalRow: row,
      hasData: (row.totalQty ?? 0) > 0,
    })),
    process,
  );
}

export function buildDisplayBoardRowsFromAggregate(aggregate, process, config) {
  if (!shouldShowProductBoardRows(process, config)) {
    return [];
  }

  if (aggregate.boards.length < 2) return [];

  return aggregate.summaries.map((summary, index) => {
    const board = aggregate.boards[index];
    const productCode =
      String(
        summary.totalRow.productCode ||
          board?.productCode ||
          board?.label ||
          "",
      ).trim() || DEFAULT_PRODUCT_CODE;
    const codeSlot = isTrackedCodeSlot(board?.codeSlot, config)
      ? board.codeSlot
      : inferCodeSlotFromBoardId(board?.id, config);

    return {
      boardId: board?.id ?? `board-${index}`,
      parentBoardId: board?.parentBoardId ?? board?.id ?? null,
      label: board?.label ?? `Bảng ${index + 1}`,
      productCode,
      codeSlot: codeSlot ?? null,
      viewGroup: board?.viewGroup ?? resolveSpecSummaryViewGroup(board) ?? null,
      totalQty: summary.totalRow.totalQty,
      okQty: summary.totalRow.okQty,
      yieldPct: summary.totalRow.yieldPct,
      ngQty: summary.totalRow.ngQty,
      ngRatePct: summary.totalRow.ngRatePct,
      defects: summary.totalRow.defects,
      defectTotal: summary.totalRow.defectTotal,
      hasData: summary.hasData,
    };
  });
}

/**
 * @param {{ dayEntry: any, process: string, dateLabel?: string, manualEntryConfig?: any, defaultProductCode?: string }} params
 */
export function buildProcessDayAggregateSummaryFromManual({
  dayEntry,
  process,
  dateLabel = "TOTAL",
  manualEntryConfig,
  defaultProductCode,
}) {
  const config = resolveManualEntryConfig(
    manualEntryConfig ?? defaultProductCode,
  );
  const boards = resolveProcessBoards(dayEntry?.[process], process, config);
  const summaries = boards.map((board) =>
    buildProcessShiftSummaryFromManual({
      boardEntry: board,
      process,
      dateLabel,
    }),
  );

  const processRow = mergeProcessBoardSummariesToProcessRow(summaries, process);
  return {
    process,
    dateLabel,
    boards,
    summaries,
    processRow,
    hasData: summaries.some((summary) => summary.hasData),
  };
}

export function resolveOutputProcessRow(processRows, outputProcess) {
  if (outputProcess) {
    const matched = processRows.find((row) => row.process === outputProcess);
    if (matched?.totalQty > 0) return matched;
  }
  return [...processRows].reverse().find((row) => row.totalQty > 0) ?? null;
}

export function resolveFinalProcessRow(
  processRows,
  outputProcess,
  processes = /** @type {readonly string[]} */ ([]),
) {
  if (outputProcess) {
    const matched = processRows.find((row) => row.process === outputProcess);
    if (matched) return matched;
  }
  const lastProcess = processes[processes.length - 1];
  if (lastProcess) {
    const matched = processRows.find((row) => row.process === lastProcess);
    if (matched) return matched;
  }
  return resolveOutputProcessRow(processRows, outputProcess);
}

export function buildDailyTotalRow(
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
    yieldPct: null,
    cumulativeYieldPct: null,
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
      total.yieldPct = chainComplete ? outputRow.yieldPct : null;
      total.cumulativeYieldPct = chainComplete
        ? outputRow.cumulativeYieldPct
        : null;
      total.ngRatePct = chainComplete ? outputRow.ngRatePct : null;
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
    total.cumulativeYieldPct = finalProcessRow?.cumulativeYieldPct ?? null;
    total.ngRatePct = pctOrZero(total.ngQty, total.totalQty);
  }

  total.defectTotal = sumDefectCounts(total.defects);
  total.defectImages = collectDefectImageLists(processRows);
  return total;
}

export function buildDailyPercentRow(totalRow) {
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

const configKeyByObject = new WeakMap();
const configKeyByCode = new Map();

export function getConfigCacheKey(input, config) {
  if (input && typeof input === "object") {
    let key = configKeyByObject.get(input);
    if (key === undefined) {
      key = JSON.stringify(config);
      configKeyByObject.set(input, key);
    }
    return key;
  }
  const code = String(input ?? config.defaultProductCode);
  let key = configKeyByCode.get(code);
  if (key === undefined) {
    key = JSON.stringify(config);
    configKeyByCode.set(code, key);
  }
  return key;
}
