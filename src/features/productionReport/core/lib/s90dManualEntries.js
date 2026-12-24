import {
  S90D_DEFECT_COLUMNS,
  addRawDefectCountsInto,
  parseNonNegativeInt,
  createEmptyDefectCounts,
  sumDefectCounts,
} from "./s90dDefectColumns";
import {
  createEmptyDefectImageUrls,
  defectKeyFromImageField,
  isDefectImageField,
  normalizeDefectImageUrl,
} from "./s90dDefectImages";
import { S90D_SHIFT_SLOTS, resolveShiftSlotKey } from "./s90dShiftSlots";

import {
  buildS90dEntryBoardSpecs,
  inferCodeSlotFromBoardId,
  isTrackedCodeSlot,
  mapLegacyCodeSlot,
  resolveCodeSlots,
} from "./s90dEntryBoardSpecs";
import {
  DEFAULT_PRODUCT_CODE,
  resolveManualEntryConfig,
  resolveProcessBoardSpecs,
  resolveSpecSummaryViewGroup,
  shouldApplyFixedBoardSpecs,
} from "./s90dManualEntryReportConfig";

/** @typedef {import("./s90dManualEntryReportConfig.js").ManualEntryConfigInput} ConfigInput */

export { DEFAULT_PRODUCT_CODE };

const DEFAULT_BOARD_ID = "board-1";
let boardIdCounter = 0;

function createBoardId() {
  boardIdCounter += 1;
  return `board-${Date.now()}-${boardIdCounter}`;
}

function createEmptyShiftEntry() {
  return {
    okQty: 0,
    ngQty: 0,
    defects: createEmptyDefectCounts(),
    defectImages: createEmptyDefectImageUrls(),
  };
}

function createEmptyShifts() {
  const shifts = {};
  for (const slot of S90D_SHIFT_SLOTS) shifts[slot] = createEmptyShiftEntry();
  return shifts;
}

function createEmptyProcessBoard(
  sequence = 1,
  id = createBoardId(),
  label,
  productCode = DEFAULT_PRODUCT_CODE,
  codeSlot = null,
  parentBoardId = null,
  viewGroup = null,
  withShifts = true,
) {
  const normalizedSlot = isTrackedCodeSlot(codeSlot)
    ? String(codeSlot).trim()
    : null;
  return {
    id,
    label: label ?? `Bảng ${sequence}`,
    productCode:
      String(productCode ?? DEFAULT_PRODUCT_CODE).trim() ||
      DEFAULT_PRODUCT_CODE,
    codeSlot: normalizedSlot,
    parentBoardId: parentBoardId ?? id,
    viewGroup: viewGroup ? String(viewGroup).trim() : null,
    shifts: withShifts ? createEmptyShifts() : null,
  };
}

function createEmptyProcessDayEntryFromSpecs(
  process,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  const config = resolveManualEntryConfig(configInput);
  const specs = buildS90dEntryBoardSpecs(process, config);
  return {
    boards: specs.map((spec, index) =>
      createEmptyProcessBoard(
        index + 1,
        spec.id,
        spec.label,
        spec.productCode,
        spec.codeSlot,
        spec.parentBoardId ?? spec.id,
        spec.viewGroup ?? null,
      ),
    ),
  };
}

export function createEmptyProcessDayEntry(
  process,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  return createEmptyProcessDayEntryFromSpecs(process, configInput);
}

export function createEmptyDayEntry(
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  const config = resolveManualEntryConfig(configInput);
  return Object.fromEntries(
    config.processes.map((process) => [
      process,
      createEmptyProcessDayEntry(process, config),
    ]),
  );
}

function normalizeProcessBoard(rawBoard, sequence = 1, config) {
  if (!rawBoard || typeof rawBoard !== "object") {
    return createEmptyProcessBoard(sequence);
  }
  // Ca được dựng ở `normalizeProcessShifts` bên dưới — không dựng ca rỗng rồi bỏ.
  const board = createEmptyProcessBoard(
    sequence,
    undefined,
    undefined,
    undefined,
    null,
    null,
    null,
    false,
  );

  board.id = String(rawBoard.id ?? board.id).trim() || createBoardId();
  board.label =
    String(rawBoard.label ?? board.label).trim() || `Bảng ${sequence}`;
  board.productCode =
    String(rawBoard.productCode ?? DEFAULT_PRODUCT_CODE).trim() ||
    DEFAULT_PRODUCT_CODE;
  const inferred = inferCodeSlotFromBoardId(board.id, config);
  const rawSlot = String(rawBoard.codeSlot ?? "").trim();
  const mapped = rawSlot ? mapLegacyCodeSlot(rawSlot, config) : inferred;
  board.codeSlot = isTrackedCodeSlot(mapped, config) ? mapped : inferred;
  board.parentBoardId =
    String(rawBoard.parentBoardId ?? board.parentBoardId ?? board.id).trim() ||
    board.id;
  board.viewGroup =
    String(rawBoard.viewGroup ?? "").trim() ||
    resolveSpecSummaryViewGroup(board) ||
    null;
  board.shifts = normalizeProcessShifts(rawBoard.shifts);
  return board;
}

function cloneBoardShifts(board) {
  return Object.fromEntries(
    Object.entries(board.shifts ?? {}).map(([slot, shift]) => [
      slot,
      {
        ...shift,
        defects: { ...shift.defects },
        defectImages: { ...shift.defectImages },
      },
    ]),
  );
}

function findLegacyBoardForEntrySpec(normalizedBoards, spec, config) {
  const direct = normalizedBoards.find((board) => board.id === spec.id);
  if (direct) return direct;

  const aliases = new Set([
    spec.codeSlot,
    ...(() => {
      const slots = resolveCodeSlots(config);
      if (spec.codeSlot === slots[0]) return ["D"];
      if (spec.codeSlot === slots[1]) return ["E"];
      if (spec.codeSlot === "75") return ["55"];
      return [];
    })(),
  ]);

  const specGroup = resolveSpecSummaryViewGroup(spec);

  const bySlot = normalizedBoards.find(
    (board) =>
      (!specGroup ||
        (resolveSpecSummaryViewGroup(board) || "65") === specGroup) &&
      aliases.has(board.codeSlot) &&
      (board.parentBoardId === spec.parentBoardId ||
        board.productCode === spec.productCode),
  );
  if (bySlot) return bySlot;

  const slots = resolveCodeSlots(config);
  if (spec.codeSlot !== slots[0]) return null;
  if (specGroup && specGroup !== "65") {
    // Cấu hình không phải S90D (VD R9J TOP/BOTTOM): bảng cũ chưa chia Type → dồn vào slot đầu.
    if (slots[0] === "D") return null;
    const exactParent = normalizedBoards.find(
      (board) => board.id === spec.parentBoardId && !board.codeSlot,
    );
    return exactParent ?? null;
  }

  const legacyParent = normalizedBoards.find(
    (board) =>
      board.id === spec.parentBoardId ||
      (!board.codeSlot &&
        matchesBoardSpec(board, { ...spec, id: spec.parentBoardId }, config)),
  );
  if (!legacyParent || legacyParent.codeSlot === slots[1]) return null;
  return legacyParent;
}

function materializeEntryBoard(spec, matchedBoard, index, config) {
  const slots = resolveCodeSlots(config);
  if (matchedBoard) {
    return {
      ...matchedBoard,
      id: spec.id,
      label: spec.label,
      productCode: spec.productCode,
      codeSlot: spec.codeSlot,
      parentBoardId: spec.parentBoardId ?? spec.id,
      viewGroup: spec.viewGroup ?? matchedBoard.viewGroup ?? null,
      shifts:
        matchedBoard.id === spec.id || matchedBoard.codeSlot === spec.codeSlot
          ? matchedBoard.shifts
          : spec.codeSlot === slots[1]
            ? Object.fromEntries(
                S90D_SHIFT_SLOTS.map((slot) => [slot, createEmptyShiftEntry()]),
              )
            : cloneBoardShifts(matchedBoard),
    };
  }

  return createEmptyProcessBoard(
    index + 1,
    spec.id,
    spec.label,
    spec.productCode,
    spec.codeSlot,
    spec.parentBoardId ?? spec.id,
    spec.viewGroup ?? null,
  );
}

function resolveEntryBoards(rawBoards, process, config) {
  const entrySpecs = buildS90dEntryBoardSpecs(process, config);
  const normalizedBoards =
    rawBoards.length > 0
      ? rawBoards.map((board, index) =>
          normalizeProcessBoard(board, index + 1, config),
        )
      : [];

  if (!config.usesProductSubCodes) {
    if (shouldApplyFixedBoardSpecs(process, config)) {
      return normalizeFixedBoards(normalizedBoards, config, process);
    }
    return normalizedBoards.length
      ? normalizedBoards
      : createEmptyProcessDayEntryFromSpecs(process, config).boards;
  }

  const claimedIds = new Set();
  return entrySpecs.map((spec, index) => {
    const matched = findLegacyBoardForEntrySpec(
      normalizedBoards.filter((board) => !claimedIds.has(board.id)),
      spec,
      config,
    );
    if (matched) claimedIds.add(matched.id);
    return materializeEntryBoard(spec, matched, index, config);
  });
}

function matchesBoardSpec(board, spec, config) {
  const boardId = String(board?.id ?? "")
    .trim()
    .toLowerCase();
  const specId = String(spec.id ?? "")
    .trim()
    .toLowerCase();
  if (boardId && specId && boardId === specId) return true;
  if (boardId && specId === `${boardId}-deco`) return true;

  const code = String(board?.productCode ?? "")
    .trim()
    .toUpperCase();
  const label = String(board?.label ?? "")
    .trim()
    .toUpperCase();
  const target = spec.productCode.toUpperCase();

  const compactCode = code.replace(/\s+/g, "");
  const compactLabel = label.replace(/\s+/g, "");
  const compactTarget = target.replace(/\s+/g, "");
  if (compactCode === compactTarget || compactLabel === compactTarget)
    return true;

  if (compactCode === "S95H65" && specId === "s95h65-deco") return true;
  if (compactCode === "S95H55" && specId === "s95h55-deco") return true;

  if (config.fixedBoardSpecsAllProcesses) {
    return code.includes(target) || label.includes(target);
  }

  if (spec.id === "assembly-inzi") {
    return code.includes("INZI") || label.includes("INZI");
  }
  if (spec.id === "assembly-mxc") {
    return code.includes("MXC") || label.includes("MXC");
  }
  return false;
}

function normalizeFixedBoards(rawBoards, config, process) {
  const boardSpecs = resolveProcessBoardSpecs(process, config);
  const boards =
    rawBoards.length > 0
      ? rawBoards.map((board, index) =>
          normalizeProcessBoard(board, index + 1, config),
        )
      : [];

  const legacySingle =
    boards.length === 1 &&
    String(boards[0].productCode ?? "").trim() === config.defaultProductCode;

  const unmatched = [...boards];

  const takeMatch = (spec) => {
    const index = unmatched.findIndex((board) =>
      matchesBoardSpec(board, spec, config),
    );
    if (index < 0) return null;
    return unmatched.splice(index, 1)[0];
  };

  return boardSpecs.map((spec, index) => {
    const matched = takeMatch(spec);
    if (matched) {
      return {
        ...matched,
        id: spec.id,
        label: spec.label,
        productCode: spec.productCode,
      };
    }

    if (legacySingle && index === 0) {
      return {
        ...boards[0],
        id: spec.id,
        label: spec.label,
        productCode: spec.productCode,
      };
    }

    return createEmptyProcessBoard(
      index + 1,
      spec.id,
      spec.label,
      spec.productCode,
    );
  });
}

function resolveDefaultBoards(
  process,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  return createEmptyProcessDayEntryFromSpecs(process, configInput).boards;
}

export function resolveProcessBoards(
  processEntry,
  process,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  const config = resolveManualEntryConfig(configInput);

  if (!processEntry || typeof processEntry !== "object") {
    return resolveDefaultBoards(process, config);
  }

  let boards;

  if (Array.isArray(processEntry.boards) && processEntry.boards.length > 0) {
    boards = processEntry.boards.map((board, index) =>
      normalizeProcessBoard(board, index + 1, config),
    );
  } else if (processEntry.shifts || processEntry.productCode !== undefined) {
    boards = [
      normalizeProcessBoard(
        {
          id: DEFAULT_BOARD_ID,
          label: "Bảng 1",
          productCode: processEntry.productCode,
          shifts: processEntry.shifts,
        },
        1,
        config,
      ),
    ];
  } else {
    return resolveDefaultBoards(process, config);
  }

  return resolveEntryBoards(boards, process, config);
}

function normalizeProcessDayEntry(
  rawEntry,
  process,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  return {
    boards: resolveProcessBoards(rawEntry, process, configInput),
  };
}

export function normalizeManualStore(
  raw,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  const config = resolveManualEntryConfig(configInput);
  if (!raw || typeof raw !== "object") return {};

  const store = {};
  for (const dateKey of Object.keys(raw)) {
    const day = raw[dateKey];
    if (!day || typeof day !== "object") continue;

    // Mọi công đoạn đều được gán ngay bên dưới — không dựng ngày rỗng rồi ghi đè.
    store[dateKey] = {};
    for (const process of config.processes) {
      store[dateKey][process] = normalizeProcessDayEntry(
        day?.[process],
        process,
        config,
      );
    }
  }

  return store;
}

export { parseNonNegativeInt };

function syncShiftNgQtyFromDefects(shift) {
  shift.ngQty = sumDefectCounts(shift.defects);
  return shift;
}

function mergeShiftEntryInto(target, source) {
  if (!source || typeof source !== "object") return;

  target.okQty += parseNonNegativeInt(source.okQty);

  addRawDefectCountsInto(target.defects, source.defects);
  const images = source.defectImages;
  if (images && typeof images === "object") {
    for (const { key } of S90D_DEFECT_COLUMNS) {
      if (target.defectImages[key]) continue;
      const imageUrl =
        normalizeDefectImageUrl(images[key]) ||
        (key === "stain" ? normalizeDefectImageUrl(images.tape) : "");
      if (imageUrl) target.defectImages[key] = imageUrl;
    }
  }

  syncShiftNgQtyFromDefects(target);
}

function normalizeProcessShifts(rawShifts) {
  const normalized = createEmptyShifts();

  for (const [slot, shift] of Object.entries(rawShifts ?? {})) {
    const targetSlot = resolveShiftSlotKey(slot);
    if (!normalized[targetSlot] || !shift || typeof shift !== "object")
      continue;
    mergeShiftEntryInto(normalized[targetSlot], shift);
  }

  return normalized;
}

export function ensureDayEntry(
  store,
  dateKey,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  if (!store[dateKey]) {
    store[dateKey] = createEmptyDayEntry(configInput);
  }
  return store[dateKey];
}

function getDayEntry(
  store,
  dateKey,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  return (
    normalizeManualStore({ [dateKey]: store[dateKey] ?? {} }, configInput)[
      dateKey
    ] ?? createEmptyDayEntry(configInput)
  );
}

function findBoardIndex(boards, boardId) {
  return boards.findIndex((board) => board.id === boardId);
}

function cloneProcessDayEntry(
  processDayEntry,
  process,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  return {
    boards: resolveProcessBoards(processDayEntry, process, configInput).map(
      (board) => ({
        ...board,
        shifts: Object.fromEntries(
          Object.entries(board.shifts).map(([slot, shift]) => [
            slot,
            {
              ...shift,
              defects: { ...shift.defects },
              defectImages: { ...shift.defectImages },
            },
          ]),
        ),
      }),
    ),
  };
}

export function getProcessEntry(
  store,
  dateKey,
  process,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  return normalizeProcessDayEntry(
    getDayEntry(store, dateKey, configInput)[process],
    process,
    configInput,
  );
}

export function updateManualProductCode(
  store,
  dateKey,
  process,
  productCode,
  boardId = DEFAULT_BOARD_ID,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  const config = resolveManualEntryConfig(configInput);
  const next = { ...store };
  const day = { ...ensureDayEntry(next, dateKey, config) };
  const processDayEntry = cloneProcessDayEntry(day[process], process, config);
  const boardIndex = findBoardIndex(processDayEntry.boards, boardId);
  const targetIndex = boardIndex >= 0 ? boardIndex : 0;

  processDayEntry.boards[targetIndex] = {
    ...processDayEntry.boards[targetIndex],
    productCode: String(productCode ?? "").trim() || DEFAULT_PRODUCT_CODE,
  };

  day[process] = processDayEntry;
  next[dateKey] = day;
  return next;
}

/** Trả về bản sao ca đã cập nhật một trường (SL đạt, số lỗi hoặc ảnh lỗi). */
function applyShiftField(sourceShift, field, value) {
  const shift = {
    ...sourceShift,
    defects: { ...sourceShift.defects },
    defectImages: { ...sourceShift.defectImages },
  };

  if (field === "okQty") {
    shift.okQty = parseNonNegativeInt(value);
  } else if (isDefectImageField(field)) {
    const defectKey = defectKeyFromImageField(field);
    if (S90D_DEFECT_COLUMNS.some(({ key }) => key === defectKey)) {
      shift.defectImages[defectKey] = normalizeDefectImageUrl(value);
    }
  } else if (S90D_DEFECT_COLUMNS.some(({ key }) => key === field)) {
    shift.defects[field] = parseNonNegativeInt(value);
    syncShiftNgQtyFromDefects(shift);
  }
  return shift;
}

export function updateManualShiftField(
  store,
  dateKey,
  process,
  shiftSlot,
  field,
  value,
  boardId = DEFAULT_BOARD_ID,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  const config = resolveManualEntryConfig(configInput);
  const next = { ...store };
  const day = { ...ensureDayEntry(next, dateKey, config) };
  const processDayEntry = cloneProcessDayEntry(day[process], process, config);
  const boardIndex = findBoardIndex(processDayEntry.boards, boardId);
  const targetIndex = boardIndex >= 0 ? boardIndex : 0;
  const board = processDayEntry.boards[targetIndex];
  board.shifts[shiftSlot] = applyShiftField(
    board.shifts[shiftSlot],
    field,
    value,
  );
  processDayEntry.boards[targetIndex] = board;
  day[process] = processDayEntry;
  next[dateKey] = day;
  return next;
}

export function ensureProcessBoardAtIndex(
  processDayEntry,
  boardIndex,
  process,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  const config = resolveManualEntryConfig(configInput);
  const next = cloneProcessDayEntry(processDayEntry, process, config);

  if (shouldApplyFixedBoardSpecs(process, config)) {
    // Mã chia Type (S90D D/E, R9J TOP/BOTTOM): bảng cố định đã được dựng theo spec × Type.
    if (config.usesProductSubCodes) return next;
    return { boards: normalizeFixedBoards(next.boards, config, process) };
  }

  while (next.boards.length < boardIndex) {
    next.boards.push(createEmptyProcessBoard(next.boards.length + 1));
  }
  return next;
}

export function mergeProcessMonthIntoStore(
  store,
  dateKeys,
  process,
  localByDate,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  const config = resolveManualEntryConfig(configInput);
  const next = { ...store };

  dateKeys.forEach((dateKey) => {
    const day = { ...ensureDayEntry(next, dateKey, config) };
    const localDay =
      localByDate[dateKey] ??
      store?.[dateKey]?.[process] ??
      createEmptyProcessDayEntry(process, config);
    day[process] = normalizeProcessDayEntry(localDay, process, config);
    next[dateKey] = day;
  });

  return next;
}

export function updateProcessMonthShiftField(
  localByDate,
  dateKey,
  process,
  boardId,
  shiftSlot,
  field,
  value,
  configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE),
) {
  // Đường nhanh: ngày đã được chuẩn hoá trong state cục bộ → chỉ thay đúng
  // bảng/ca đang sửa, giữ nguyên tham chiếu các bảng khác (React bỏ qua render).
  const current = localByDate[dateKey];
  const boards = Array.isArray(current?.boards) ? current.boards : null;
  const boardIndex = boards ? findBoardIndex(boards, boardId) : -1;
  const board = boardIndex >= 0 ? boards[boardIndex] : null;
  if (board?.shifts?.[shiftSlot]) {
    const nextBoards = boards.slice();
    nextBoards[boardIndex] = {
      ...board,
      shifts: {
        ...board.shifts,
        [shiftSlot]: applyShiftField(board.shifts[shiftSlot], field, value),
      },
    };
    return { ...localByDate, [dateKey]: { ...current, boards: nextBoards } };
  }

  const config = resolveManualEntryConfig(configInput);
  const fakeStore = {
    [dateKey]: {
      [process]:
        localByDate[dateKey] ?? createEmptyProcessDayEntry(process, config),
    },
  };
  const updated = updateManualShiftField(
    fakeStore,
    dateKey,
    process,
    shiftSlot,
    field,
    value,
    boardId,
    config,
  );

  return {
    ...localByDate,
    [dateKey]: updated[dateKey][process],
  };
}
