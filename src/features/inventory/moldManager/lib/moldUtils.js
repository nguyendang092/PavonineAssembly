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

const MOLD_LOCAL_IMAGE_RE =
  /^((?:https?:\/\/[^/]+)?\/picture\/molds\/)([^/?#]+)\.[a-z0-9]+$/i;

/** Đổi ảnh gốc `/picture/molds/<tên>.<đuôi>` (cả URL tuyệt đối) sang một bản tối ưu. */
function moldVariantPath(full, folder, ext) {
  const m = full && MOLD_LOCAL_IMAGE_RE.exec(full);
  return m ? `${m[1]}${folder}/${m[2]}.${ext}` : full;
}

/**
 * Ảnh thu nhỏ WebP 800px (tạo bằng `python scripts/build-mold-thumbs.py`) cho ảnh nằm
 * trong `/picture/molds` — dùng ở bảng và popup chi tiết khuôn.
 * Ảnh ngoài thư mục đó (URL, blob…) trả lại nguyên đường dẫn.
 */
export const getImageThumbPath = (cellValue) =>
  moldVariantPath(getImagePath(cellValue), "thumbs", "webp");

/**
 * Ảnh lớn JPEG 1920px (cùng script) — dùng khi phóng to và xuất Excel. Ảnh gốc 4–10 MB
 * đã được script chuyển ra `assets-src/molds`, không còn phục vụ trên web.
 */
export const getImageLargePath = (cellValue) =>
  moldVariantPath(getImagePath(cellValue), "large", "jpg");

/**
 * Bản tối ưu chưa có (ảnh mới chép vào, chưa chạy script) → thử lần lượt các đường dẫn
 * dự phòng (vd ảnh lớn rồi ảnh gốc), mỗi đường dẫn một lần. Trả `true` khi đã đổi `src`.
 */
export function fallbackToFullImage(event, fallbacks) {
  const el = event?.currentTarget;
  if (!el) return false;
  const list = (Array.isArray(fallbacks) ? fallbacks : [fallbacks])
    .map((v) => String(v ?? "").trim())
    .filter(Boolean);
  const current = el.getAttribute("src");
  let step = Number(el.dataset.thumbFallback || 0);
  while (step < list.length) {
    const next = list[step];
    step += 1;
    if (next === current) continue;
    el.dataset.thumbFallback = String(step);
    el.src = next;
    return true;
  }
  el.dataset.thumbFallback = String(step);
  return false;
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
