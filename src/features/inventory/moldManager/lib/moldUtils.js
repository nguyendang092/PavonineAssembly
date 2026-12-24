import { MOLD_COLUMNS, MOLD_COLUMN_TRANSLATION_KEYS } from "./moldConstants";

const toSafeKey = (col) => col.replace(/[^a-zA-Z0-9_]/g, "_");

export const fromSafeKey = (key, columns = MOLD_COLUMNS) => {
  const map = {};
  columns.forEach((c) => {
    map[toSafeKey(c)] = c;
  });
  return map[key] || key;
};

export const getImagePath = (cellValue) => {
  const raw = String(cellValue ?? "").trim();
  if (!raw) return null;
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  if (raw.startsWith("/")) return raw;
  return `/picture/molds/${raw}`;
};

/**
 * Ảnh thu nhỏ WebP (tạo bằng `python scripts/build-mold-thumbs.py`) cho ảnh nằm trong
 * `/picture/molds`. Ảnh gốc là ảnh chụp 5–10 MB — chỉ dùng khi phóng to / xuất Excel.
 * Ảnh ngoài thư mục đó (URL, blob…) trả lại nguyên đường dẫn.
 */
export const getImageThumbPath = (cellValue) => {
  const full = getImagePath(cellValue);
  const m = full && /^\/picture\/molds\/([^/?#]+)\.[a-z0-9]+$/i.exec(full);
  return m ? `/picture/molds/thumbs/${m[1]}.webp` : full;
};

/** Ảnh thu nhỏ chưa có (ảnh mới chép vào) → đổi sang ảnh gốc, một lần. */
export function fallbackToFullImage(event, fullSrc) {
  const el = event?.currentTarget;
  const src = String(fullSrc ?? "").trim();
  if (!el || !src || el.dataset.thumbFallback === "1") return false;
  if (el.getAttribute("src") === src) return false;
  el.dataset.thumbFallback = "1";
  el.src = src;
  return true;
}

/** Chrome/OneDrive đôi khi lỗi ERR_CACHE_READ_FAILURE — thử lại 1 lần, bỏ cache. */
export function retryImageSrcOnce(event, originalSrc) {
  const el = event?.currentTarget;
  const src = String(originalSrc ?? "").trim();
  if (!el || !src || el.dataset.cacheRetry === "1") return false;
  el.dataset.cacheRetry = "1";
  const join = src.includes("?") ? "&" : "?";
  el.src = `${src}${join}_r=${Date.now()}`;
  return true;
}

export const formatMoldNumber = (value) => {
  if (value == null || value === "") return "—";
  const num = parseInt(String(value).replace(/,/g, ""), 10);
  if (Number.isNaN(num)) return String(value);
  return num.toLocaleString("vi-VN");
};

export const formatMoldNumberCompact = (value) => {
  const num = parseInt(String(value ?? "").replace(/,/g, ""), 10);
  if (Number.isNaN(num)) return "0";
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString("vi-VN");
};

export const getMoldFilterOptions = (molds, columnName) =>
  Array.from(
    new Set(
      molds
        .map((m) => m[columnName])
        .filter((v) => v !== undefined && v !== ""),
    ),
  ).sort();

export const getColumnTranslationKey = (col) => {
  if (col.startsWith("Prev ") && col.includes("Shots")) return "prevShots";
  return MOLD_COLUMN_TRANSLATION_KEYS[col] || col;
};

export const getPrevMonthLabel = () => {
  const month = new Date().getMonth(); // 0 = tháng 1 → tháng trước là 12
  const mm = String(month === 0 ? 12 : month).padStart(2, "0");
  return `Prev ${mm} Shots`;
};

export const normalizeMoldForSave = (obj, id, no, columns = MOLD_COLUMNS) => {
  const result = { id, No: no };
  columns.forEach((col) => {
    if (col === "No") return;
    result[toSafeKey(col)] = obj[col] ?? "";
  });
  return result;
};
