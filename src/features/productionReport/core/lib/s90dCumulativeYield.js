import { S90D_CODE_SLOTS } from "./s90dEntryBoardSpecs";
import { findMergedBoardRowForProduct } from "./s90dProcessChain";

function isTrackedCodeSlotForYield(codeSlot, codeSlots) {
  const slot = String(codeSlot ?? "").trim();
  if (!slot) return false;
  if (codeSlots?.length) return codeSlots.includes(slot);
  return slot === "D" || slot === "E" || slot === "65" || slot === "75" || slot === "85" || slot === "55";
}

/** Công đoạn hiển thị hiệu suất = (SL đạt/Tổng SL) / hiệu suất công đoạn trước (cùng mã/Code). */
const S90D_CHAIN_DISPLAY_YIELD_PROCESSES = new Set([
  "MC",
  "HAIRLINE",
  "ANODIZING",
  "ASSEMBLY",
]);

/**
 * Báo cáo khai báo `chainProcesses` (vd. R9J: HAIRLINE → PRESS → CNC → …) thì
 * công đoạn đầu là gốc, mọi công đoạn sau nối chuỗi theo đúng thứ tự đó.
 * Không khai báo → giữ quy tắc cũ (gốc = PRESS, danh sách cố định).
 */
function isChainDisplayProcess(process, options) {
  if (options?.chainProcesses?.length) {
    return options.chainProcesses.indexOf(process) > 0;
  }
  return S90D_CHAIN_DISPLAY_YIELD_PROCESSES.has(process);
}

function isStraightYieldStart(process, options) {
  return process === (options?.chainProcesses?.[0] ?? "PRESS");
}

function isStraightYieldProcess(process, options) {
  if (options?.chainProcesses?.length) {
    return options.chainProcesses.includes(process);
  }
  return S90D_STRAIGHT_YIELD_PROCESSES.includes(process);
}

export function roundYieldPct(value) {
  if (value == null || Number.isNaN(value)) return null;
  const rounded = Math.round(Number(value) * 10) / 10;
  return Math.min(100, Math.max(0, rounded));
}

function computeStepYieldPct(row) {
  if (!row?.totalQty) return null;
  return roundYieldPct((row.okQty / row.totalQty) * 100);
}

function applyRowDisplayYield(row, process, previousDisplayYield, options = {}) {
  const { emptyAsNull = false } = options;
  const stepYield = computeStepYieldPct(row);
  row.stepYieldPct = stepYield;

  if (emptyAsNull && !row.totalQty) {
    row.yieldPct = null;
    return null;
  }

  if (stepYield == null) {
    row.yieldPct = null;
    return null;
  }

  if (isChainDisplayProcess(process, options) && previousDisplayYield) {
    row.yieldPct = roundYieldPct((stepYield / previousDisplayYield) * 100);
  } else {
    row.yieldPct = stepYield;
  }

  return row.yieldPct;
}

function findBoardRowByCodeSlot(processDetails, process, codeSlot) {
  const detail = processDetails?.find((item) => item.process === process);
  return detail?.boardRows?.find((board) => board.codeSlot === codeSlot) ?? null;
}

/**
 * Hiệu suất theo từng Code D / Code E xuyên suốt chuỗi công đoạn.
 * PRESS = SL đạt/Tổng SL; MC+ = bước hiện tại / hiệu suất công đoạn trước (cùng code).
 */
export function applyS90dCodeSlotYieldMetrics(
  processDetails,
  processRows,
  processes,
  options = {},
) {
  for (const codeSlot of options.codeSlots?.length
    ? options.codeSlots
    : S90D_CODE_SLOTS) {
    let previousDisplayYield = null;

    for (const process of processes ?? []) {
      const boardRow = findBoardRowByCodeSlot(processDetails, process, codeSlot);
      if (!boardRow) continue;

      const displayYield = applyRowDisplayYield(
        boardRow,
        process,
        previousDisplayYield,
        options,
      );

      if (displayYield != null && boardRow.totalQty > 0) {
        previousDisplayYield = displayYield;
      } else {
        previousDisplayYield = null;
      }
    }
  }

  for (const process of processes ?? []) {
    const row = processRows?.find((item) => item.process === process);
    const detail = processDetails?.find((item) => item.process === process);
    if (!row) continue;

    row.stepYieldPct = computeStepYieldPct(row);

    if (options.emptyAsNull && !row.totalQty) {
      row.yieldPct = null;
      continue;
    }

    const codeBoards = (detail?.boardRows ?? []).filter((board) =>
      isTrackedCodeSlotForYield(board.codeSlot, options.codeSlots),
    );

    if (!isChainDisplayProcess(process, options)) {
      row.yieldPct = row.stepYieldPct;
      continue;
    }

    const displayYields = codeBoards
      .map((board) => board.yieldPct)
      .filter((value) => value != null && Number.isFinite(value));

    if (displayYields.length > 0) {
      row.yieldPct = roundYieldPct(
        displayYields.reduce((sum, value) => sum + value, 0) /
          displayYields.length,
      );
    } else {
      row.yieldPct = row.stepYieldPct;
    }
  }

  applyS90dCumulativeYieldPct(processRows, options);
}

/**
 * Hiệu suất theo từng mã hàng (vd. S95H65 Deco / R9J65) xuyên suốt chuỗi công đoạn.
 * PRESS, MC = SL đạt/Tổng SL; HAIRLINE+ = bước hiện tại / hiệu suất công đoạn trước (cùng mã).
 */
export function applyS90dProductBoardYieldMetrics(
  processDetails,
  processRows,
  processes,
  productCodes = [],
  options = {},
) {
  for (const productCode of productCodes) {
    let previousDisplayYield = null;

    for (const process of processes ?? []) {
      const detail = processDetails?.find((item) => item.process === process);
      const boardRow = findMergedBoardRowForProduct(detail, productCode);
      if (!boardRow) continue;

      const displayYield = applyRowDisplayYield(
        boardRow,
        process,
        previousDisplayYield,
        options,
      );

      if (displayYield != null && boardRow.totalQty > 0) {
        previousDisplayYield = displayYield;
      } else {
        previousDisplayYield = null;
      }
    }
  }

  for (const process of processes ?? []) {
    const row = processRows?.find((item) => item.process === process);
    const detail = processDetails?.find((item) => item.process === process);
    if (!row) continue;

    row.stepYieldPct = computeStepYieldPct(row);

    if (options.emptyAsNull && !row.totalQty) {
      row.yieldPct = null;
      continue;
    }

    const productBoards = detail?.boardRows ?? [];

    if (!isChainDisplayProcess(process, options)) {
      row.yieldPct = row.stepYieldPct;
      continue;
    }

    const displayYields = productBoards
      .map((board) => board.yieldPct)
      .filter((value) => value != null && Number.isFinite(value));

    if (displayYields.length > 0) {
      row.yieldPct = roundYieldPct(
        displayYields.reduce((sum, value) => sum + value, 0) /
          displayYields.length,
      );
    } else {
      row.yieldPct = row.stepYieldPct;
    }
  }

  applyS90dCumulativeYieldPct(processRows, options);
}

/**
 * Hiển thị hiệu suất tab ngày/tổng (không tách Code D/E / mã hàng):
 * - PRESS = SL đạt / Tổng SL
 * - MC = (SL đạt / Tổng SL) / hiệu suất PRESS * 100
 * - HAIRLINE = … / hiệu suất MC * 100
 * - ANODIZING = … / hiệu suất HAIRLINE * 100
 * - ASSEMBLY = … / hiệu suất ANODIZING * 100
 */
export function applyS90dDisplayYieldPct(processRows, options = {}) {
  const { emptyAsNull = false } = options;
  let previousDisplayYield = null;

  (processRows ?? []).forEach((row) => {
    const displayYield = applyRowDisplayYield(
      row,
      row.process,
      previousDisplayYield,
      options,
    );

    if (displayYield != null && row.totalQty > 0) {
      previousDisplayYield = displayYield;
    } else if (emptyAsNull && !row.totalQty) {
      previousDisplayYield = null;
    }
  });
}

/**
 * Tỷ lệ đạt thẳng (직진율) — nhân chuỗi theo cột Tỷ lệ đạt:
 * - PRESS = tỷ lệ đạt PRESS
 * - MC = tỷ lệ đạt MC × tỷ lệ đạt PRESS
 * - HAIRLINE = tỷ lệ đạt HAIRLINE × tỷ lệ đạt thẳng công đoạn trước (MC hoặc PRESS)
 * - ANODIZING = tỷ lệ đạt ANODIZING × tỷ lệ đạt thẳng HAIRLINE
 * - ASSEMBLY = tỷ lệ đạt ASSEMBLY × tỷ lệ đạt thẳng ANODIZING
 * - TOTAL = tỷ lệ đạt thẳng ASSEMBLY
 */
const S90D_STRAIGHT_YIELD_PROCESSES = Object.freeze([
  "PRESS",
  "MC",
  "HAIRLINE",
  "ANODIZING",
  "ASSEMBLY",
]);
export function computeS90dStraightYieldPct(chainYield, previousStraightYield) {
  if (
    chainYield == null ||
    previousStraightYield == null ||
    chainYield === "" ||
    previousStraightYield === ""
  ) {
    return null;
  }
  return roundYieldPct((Number(chainYield) * Number(previousStraightYield)) / 100);
}

/** @deprecated Dùng {@link computeS90dStraightYieldPct}. Giữ alias cho test cũ. */
export function computeS90dCumulativeYieldPct(
  chainYield,
  previousStraightYield,
) {
  if (previousStraightYield == null) {
    return roundYieldPct(chainYield ?? 0) ?? 0;
  }
  return computeS90dStraightYieldPct(chainYield, previousStraightYield) ?? 0;
}

function resolveRowChainYield(row, { emptyAsNull = false } = {}) {
  if (!row?.totalQty) return null;
  if (emptyAsNull && !row.totalQty) return null;
  return row.yieldPct ?? row.stepYieldPct ?? computeStepYieldPct(row);
}

export function applyS90dCumulativeYieldPct(processRows, options = {}) {
  const { emptyAsNull = false } = options;
  let previousStraight = null;

  for (const row of processRows ?? []) {
    if (!row.totalQty) {
      row.cumulativeYieldPct = null;
      continue;
    }

    const chainYield = resolveRowChainYield(row, { emptyAsNull });

    if (isStraightYieldStart(row.process, options)) {
      row.cumulativeYieldPct =
        chainYield != null ? roundYieldPct(chainYield) : null;
      previousStraight = row.cumulativeYieldPct;
      continue;
    }

    if (!isStraightYieldProcess(row.process, options)) {
      row.cumulativeYieldPct = null;
      continue;
    }

    row.cumulativeYieldPct = computeS90dStraightYieldPct(
      chainYield,
      previousStraight,
    );

    if (row.cumulativeYieldPct != null) {
      previousStraight = row.cumulativeYieldPct;
    }
  }
}

export function applyS90dProcessYieldMetrics(processRows, options = {}) {
  applyS90dDisplayYieldPct(processRows, options);
  applyS90dCumulativeYieldPct(processRows, options);
}

export function applyS90dReportYieldMetrics(
  {
    processDetails = [],
    processRows = [],
    processes = /** @type {readonly string[]} */ ([]),
    usesProductSubCodes = false,
    fixedBoardSpecsAllProcesses = false,
    fixedBoardSpecs = [],
    codeSlots,
    yieldChainProcesses = null,
  },
  baseOptions = {},
) {
  const options = yieldChainProcesses?.length
    ? { ...baseOptions, chainProcesses: yieldChainProcesses }
    : baseOptions;
  if (usesProductSubCodes) {
    applyS90dCodeSlotYieldMetrics(
      processDetails,
      processRows,
      processes,
      { ...options, codeSlots },
    );
    return;
  }

  if (fixedBoardSpecsAllProcesses && fixedBoardSpecs?.length) {
    const productCodes = fixedBoardSpecs.map((spec) => spec.productCode);
    applyS90dProductBoardYieldMetrics(
      processDetails,
      processRows,
      processes,
      productCodes,
      options,
    );
    return;
  }

  applyS90dProcessYieldMetrics(processRows, options);
}
