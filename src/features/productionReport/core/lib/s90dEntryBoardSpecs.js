import {
  DEFAULT_PRODUCT_CODE,
  S90D_SIZE_SLOTS,
  resolveManualEntryConfig,
  resolveProcessBoardSpecs,
  shouldApplyFixedBoardSpecs,
} from "./s90dManualEntryReportConfig";

/** @typedef {import("./s90dManualEntryReportConfig.js").ManualEntryConfigInput} ConfigInput */

export const S90D_CODE_SLOTS = Object.freeze(["D", "E"]);
const S90D_TYPE_SLOT_LABEL = "Type";

export function resolveCodeSlots(config) {
  return config?.codeSlots?.length ? config.codeSlots : S90D_CODE_SLOTS;
}

export function formatCodeSlotProductCode(defaultProductCode, codeSlot) {
  const base = String(defaultProductCode ?? "").replace(/\s+/g, "");
  const slot = String(codeSlot ?? "").replace(/\s+/g, "");
  if (!slot) return base;
  if (!base) return slot;
  const upperBase = base.toUpperCase();
  const upperSlot = slot.toUpperCase();
  if (upperSlot.startsWith(upperBase)) return `${base}${slot.slice(base.length)}`;
  return `${base}${slot}`;
}

function codeSlotToIdSuffix(codeSlot) {
  return String(codeSlot ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
}

/** Slot luôn được nhận kể cả khi gọi không kèm config (S90D D/E, R95D size, R9J TOP/BOTTOM). */
const LEGACY_TRACKED_CODE_SLOTS = new Set(["D", "E", "65", "75", "85", "55", "TOP", "BOTTOM"]);

export function isTrackedCodeSlot(codeSlot, config) {
  const slot = String(codeSlot ?? "").trim();
  if (!slot) return false;
  const slots = resolveCodeSlots(config);
  if (slots.includes(slot)) return true;
  return LEGACY_TRACKED_CODE_SLOTS.has(slot);
}

export function formatS90dTypeSlotLabel(codeSlot, config) {
  const slot = String(codeSlot ?? "").trim();
  if (!slot) return "";
  if (config?.codeSlotLabelPrefix === "") return slot;
  if (slot === "D" || slot === "E") return `${S90D_TYPE_SLOT_LABEL} ${slot}`;
  return slot;
}

export function codeSlotCssTone(codeSlot) {
  const slot = String(codeSlot ?? "").trim();
  if (slot === "D" || slot === "65" || slot === "TOP") return "d";
  if (slot === "E" || slot === "75" || slot === "BOTTOM") return "e";
  if (slot === "85") return "f";
  return "";
}

export function inferCodeSlotFromBoardId(boardId, config) {
  const id = String(boardId ?? "").trim().toLowerCase();
  const match = id.match(/-code-?([a-z0-9]+)$/i);
  if (!match) return null;

  const raw = match[1].toLowerCase();
  const slots = resolveCodeSlots(config);

  if (raw === "d") return slots[0] ?? "D";
  if (raw === "e") return slots[1] ?? "E";

  const fromSlots = slots.find((slot) => codeSlotToIdSuffix(slot) === raw);
  if (fromSlots) return fromSlots;
  if (raw === "55" && slots.includes("75")) return "75";
  if (raw === "65" || raw === "75" || raw === "85" || raw === "55") return raw;
  return null;
}

export function mapLegacyCodeSlot(codeSlot, config) {
  const slot = String(codeSlot ?? "").trim();
  const slots = resolveCodeSlots(config);
  if (slot === "D") return slots[0] ?? "D";
  if (slot === "E") return slots[1] ?? "E";
  if (slot === "55" && slots.includes("75")) return "75";
  return slot;
}

function isS90dTypeSubcodeConfig(config) {
  return (
    config?.usesProductSubCodes &&
    config.defaultProductCode === DEFAULT_PRODUCT_CODE &&
    resolveCodeSlots(config)[0] === "D"
  );
}

function s90dSizeProductCode(baseProductCode, size) {
  const base = String(baseProductCode ?? "").trim() || DEFAULT_PRODUCT_CODE;
  if (size === "65") return base;
  const suffix = base.replace(/^S90D\s*/i, "").trim();
  return suffix ? `S90D${size} ${suffix}` : `S90D${size}`;
}

function s90dSizedBoardId(baseId, size) {
  return size === "65" ? baseId : `${baseId.replace(/-code/i, `-${size}-code`)}`;
}

/** @returns {Array<{ id: string, label: string, productCode: string, codeSlot?: string|null, parentBoardId?: string, viewGroup?: string }>} */
export function buildS90dEntryBoardSpecs(process, configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE)) {
  const config = resolveManualEntryConfig(configInput);
  const codeSlots = resolveCodeSlots(config);

  if (!config.usesProductSubCodes) {
    const boardSpecs = resolveProcessBoardSpecs(process, config);
    if (boardSpecs.length) {
      return boardSpecs.map((spec) => ({
        id: spec.id,
        label: spec.label,
        productCode: spec.productCode,
        codeSlot: spec.codeSlot ?? null,
        parentBoardId: spec.id,
        viewGroup: spec.viewGroup ?? null,
      }));
    }
    return [
      {
        id: "board-1",
        label: "Bảng 1",
        productCode: config.defaultProductCode,
        codeSlot: null,
        parentBoardId: "board-1",
        viewGroup: null,
      },
    ];
  }

  if (isS90dTypeSubcodeConfig(config)) {
    if (shouldApplyFixedBoardSpecs(process, config)) {
      return (config.fixedBoardSpecs ?? []).flatMap((spec) =>
        S90D_SIZE_SLOTS.flatMap((size) =>
          codeSlots.map((codeSlot) => {
            const typeId = `${spec.id}-code${codeSlotToIdSuffix(codeSlot)}`;
            return {
              id: s90dSizedBoardId(typeId, size),
              label: `${s90dSizeProductCode(spec.productCode, size)} · ${formatS90dTypeSlotLabel(codeSlot, config)}`,
              productCode: s90dSizeProductCode(spec.productCode, size),
              codeSlot,
              viewGroup: size,
              parentBoardId: size === "65" ? spec.id : `${spec.id}-${size}`,
            };
          }),
        ),
      );
    }

    const processKey = String(process ?? "process").toLowerCase();
    return S90D_SIZE_SLOTS.flatMap((size) =>
      codeSlots.map((codeSlot) => {
        const typeId = `${processKey}-code${codeSlotToIdSuffix(codeSlot)}`;
        return {
          id: s90dSizedBoardId(typeId, size),
          label:
            size === "65"
              ? formatS90dTypeSlotLabel(codeSlot, config)
              : `${s90dSizeProductCode(config.defaultProductCode, size)} · ${formatS90dTypeSlotLabel(codeSlot, config)}`,
          productCode: s90dSizeProductCode(config.defaultProductCode, size),
          codeSlot,
          viewGroup: size,
          parentBoardId: s90dSizedBoardId(typeId, size),
        };
      }),
    );
  }

  if (shouldApplyFixedBoardSpecs(process, config)) {
    return (config.fixedBoardSpecs ?? []).flatMap((spec) =>
      codeSlots.map((codeSlot) => ({
        id: `${spec.id}-code${codeSlotToIdSuffix(codeSlot)}`,
        label: `${spec.label} · ${formatS90dTypeSlotLabel(codeSlot, config)}`,
        productCode: spec.productCode,
        codeSlot,
        parentBoardId: spec.id,
        viewGroup: spec.viewGroup ?? null,
      })),
    );
  }

  const processKey = String(process ?? "process").toLowerCase();
  return codeSlots.map((codeSlot) => ({
    id: `${processKey}-code${codeSlotToIdSuffix(codeSlot)}`,
    label: formatS90dTypeSlotLabel(codeSlot, config),
    productCode: config.defaultProductCode,
    codeSlot,
    parentBoardId: `${processKey}-code${codeSlotToIdSuffix(codeSlot)}`,
    viewGroup: null,
  }));
}

export function resolveDisplayBoardGroupKey(board) {
  if (board?.parentBoardId) return String(board.parentBoardId).trim();
  const inferredParent = String(board?.id ?? "")
    .trim()
    .replace(/-code-?[a-z0-9]+$/i, "");
  return inferredParent || String(board?.productCode ?? "").trim();
}

/**
 * Sắp lại thứ tự HIỂN THỊ các bảng trong cùng một nhóm (cùng mã/size) theo `slotOrder`
 * (VD S90D: ["E", "D"] → Type E đứng trên Type D). Không đổi dữ liệu lưu, chỉ đổi thứ tự vẽ;
 * thứ tự giữa các nhóm và bảng không có Type giữ nguyên.
 */
export function orderBoardsByCodeSlot(boards = [], slotOrder = null) {
  if (!Array.isArray(slotOrder) || slotOrder.length < 2 || boards.length < 2) return boards;
  const rankOf = (board) => {
    const rank = slotOrder.indexOf(String(board?.codeSlot ?? "").trim());
    return rank < 0 ? slotOrder.length : rank;
  };
  // Nhóm = id bảng bỏ đuôi "-code<slot>" (press-codee / press-coded → "press";
  // press-75-codee → "press-75"), vì parentBoardId của S90D có thể khác nhau giữa các Type.
  const groupKeyOf = (board) =>
    String(board?.id ?? "")
      .trim()
      .replace(/-code-?[a-z0-9]+$/i, "") || resolveDisplayBoardGroupKey(board);
  const groupFirstIndex = new Map();
  boards.forEach((board, index) => {
    const key = groupKeyOf(board);
    if (!groupFirstIndex.has(key)) groupFirstIndex.set(key, index);
  });
  return boards
    .map((board, index) => ({ board, index }))
    .sort(
      (a, b) =>
        groupFirstIndex.get(groupKeyOf(a.board)) -
          groupFirstIndex.get(groupKeyOf(b.board)) ||
        rankOf(a.board) - rankOf(b.board) ||
        a.index - b.index,
    )
    .map(({ board }) => board);
}

export function shouldShowProductBoardRows(process, configInput = /** @type {ConfigInput} */ (DEFAULT_PRODUCT_CODE)) {
  const config = resolveManualEntryConfig(configInput);
  const boardSpecs = resolveProcessBoardSpecs(process, config);
  if (boardSpecs.length >= 2) return true;
  return config.usesProductSubCodes;
}
