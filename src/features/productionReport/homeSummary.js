/**
 * Bản tóm tắt sản lượng theo ngày cho trang chủ.
 *
 * Trang chủ chỉ cần, mỗi ngày, mỗi công đoạn: tổng / OK / NG và số lỗi theo loại. Dữ liệu
 * nhập tay đầy đủ (kèm ảnh lỗi, từng ca, từng mã) nặng ~3 MB / tháng / báo cáo, nên ngoài
 * `{firebaseRoot}` còn lưu thêm một bản tóm tắt nhỏ (~30 KB / tháng):
 *
 *   {gốc báo cáo}/homeSummary/{yyyy-MM} = {
 *     v: HOME_SUMMARY_VERSION,
 *     checksum,            // = {firebaseRoot}/_meta/months/{yyyy-MM}/checksum lúc tính
 *     updatedAt,
 *     days: { "yyyy-MM-dd": [[công đoạn, tổng, OK, NG, { loại lỗi: số }], …] },
 *   }
 *
 * Bản tóm tắt chỉ được dùng khi `checksum` khớp checksum tháng trong `_meta` (cùng giá trị
 * mà trang nhập liệu ghi mỗi lần lưu). Lệch — vì ghi tóm tắt lỗi, ghi đè cả gốc, đổi cách
 * tính (`HOME_SUMMARY_VERSION`) — thì trang chủ tự quay về đọc dữ liệu đầy đủ và tính lại,
 * nên tóm tắt cũ không bao giờ được hiển thị.
 */
import { createEmptyDefectCounts } from "./core/lib/s90dDefectColumns";
import { buildMonthDailySummariesFromManual } from "./core/lib/buildS90dFromManual";
import { normalizeManualStore } from "./core/lib/s90dManualEntries";
import { extractMonthSlice } from "./manualEntriesMonthUtils";

/** Tăng khi đổi cách tính / định dạng → mọi bản tóm tắt cũ tự bị bỏ qua và tính lại. */
export const HOME_SUMMARY_VERSION = 1;

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** `s90d/manualEntries` → `s90d/homeSummary` (cùng nhánh, cùng luật đọc / ghi). */
export function homeSummaryRoot(firebaseRoot) {
  const root = String(firebaseRoot ?? "").replace(/\/+$/, "");
  const cut = root.lastIndexOf("/");
  return cut > 0 ? `${root.slice(0, cut)}/homeSummary` : `${root}_homeSummary`;
}

/** Một ngày (kết quả `buildMonthDailySummariesFromManual`) → mảng gọn để lưu. */
export function compactDailySummary(daily) {
  return (daily?.processRows ?? []).map((row) => {
    const defects = {};
    for (const [key, count] of Object.entries(row.defects ?? {})) {
      if (count) defects[key] = count;
    }
    return [
      row.process,
      row.totalQty ?? 0,
      row.okQty ?? 0,
      row.ngQty ?? 0,
      defects,
    ];
  });
}

/**
 * `days` đã lưu → danh sách ngày dạng `{ dateKey, processRows }` mà
 * `summarizeProductRange` đọc. Firebase bỏ object rỗng / đổi mảng thành object → đọc mềm.
 */
export function expandHomeSummaryDays(days) {
  const out = [];
  for (const [dateKey, rows] of Object.entries(days ?? {})) {
    if (!DATE_KEY_RE.test(dateKey)) continue;
    const processRows = Object.values(rows ?? {}).map((row) => {
      const [process, totalQty, okQty, ngQty, defects] = Object.values(
        row ?? {},
      );
      const counts = createEmptyDefectCounts();
      for (const [key, count] of Object.entries(defects ?? {})) {
        counts[key] = Number(count) || 0;
      }
      return {
        process,
        totalQty: Number(totalQty) || 0,
        okQty: Number(okQty) || 0,
        ngQty: Number(ngQty) || 0,
        defects: counts,
      };
    });
    out.push({ dateKey, processRows });
  }
  return out.sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1));
}

/** Tóm tắt tháng còn dùng được: đúng phiên bản và khớp checksum tháng hiện tại. */
export function isHomeSummaryFresh(node, metaChecksum) {
  return Boolean(
    node &&
    metaChecksum &&
    node.v === HOME_SUMMARY_VERSION &&
    node.checksum === metaChecksum,
  );
}

/** Các ngày (đã sắp xếp) của tháng `monthKey` có trong `store`. */
export function monthDateKeysInStore(store, monthKey) {
  return Object.keys(extractMonthSlice(store, monthKey))
    .filter((key) => DATE_KEY_RE.test(key))
    .sort();
}

/** Từ danh sách ngày đã tóm tắt → node lưu Firebase. */
export function buildHomeSummaryNode(dailies, checksum) {
  const days = {};
  for (const daily of dailies ?? []) {
    if (daily?.dateKey) days[daily.dateKey] = compactDailySummary(daily);
  }
  return {
    v: HOME_SUMMARY_VERSION,
    checksum: String(checksum ?? ""),
    updatedAt: Date.now(),
    days,
  };
}

/**
 * Node tóm tắt cho một tháng. Lát tháng được chuẩn hoá lại trước khi tính (bỏ `_updatedAt`,
 * dữ liệu cũ…) để ra đúng số trang chủ tính từ Firebase — chuẩn hoá lặp lại không đổi kết quả.
 */
export function buildHomeSummaryMonth({
  store,
  monthKey,
  manualEntryConfig,
  checksum,
}) {
  const monthStore = normalizeManualStore(
    extractMonthSlice(store, monthKey),
    manualEntryConfig,
  );
  const dailies = buildMonthDailySummariesFromManual({
    store: monthStore,
    dateKeys: monthDateKeysInStore(monthStore, monthKey),
    manualEntryConfig,
  });
  return buildHomeSummaryNode(dailies, checksum);
}
