import { addDays, format, parseISO } from "date-fns";
import {
  S90D_DEFECT_COLUMNS,
  createEmptyDefectCounts,
} from "@/features/productionReport/core/lib/s90dDefectColumns";

/** Thứ tự công đoạn khi gộp nhiều mã hàng (mỗi mã chỉ có một phần trong số này). */
const PROCESS_DISPLAY_ORDER = Object.freeze([
  "MC",
  "PRESS",
  "HAIRLINE",
  "CNC",
  "ANODIZING",
  "ASSEMBLY",
]);

/** yyyy-MM-dd → dãy ngày tăng dần, kết thúc ở `endDateKey`, dài `days` ngày. */
export function buildRangeDateKeys(endDateKey, days) {
  const end = parseISO(endDateKey);
  const count = Math.max(1, Math.floor(Number(days) || 1));
  return Array.from({ length: count }, (_, i) =>
    format(addDays(end, i - count + 1), "yyyy-MM-dd"),
  );
}

/** Các tháng (yyyy-MM) mà dãy ngày chạm tới, giữ thứ tự. */
export function monthKeysForDateKeys(dateKeys) {
  return [...new Set(dateKeys.map((key) => key.slice(0, 7)))];
}

/** % thay đổi so với kỳ trước; `null` khi kỳ trước bằng 0 (không so được). */
export function percentChange(current, previous) {
  if (!Number.isFinite(previous) || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export function ratePct(part, total) {
  return total > 0 ? (part / total) * 100 : null;
}

function createEmptyTotals() {
  return {
    totalQty: 0,
    okQty: 0,
    ngQty: 0,
    defects: createEmptyDefectCounts(),
    byProcess: {},
  };
}

function addProcessRow(totals, row) {
  totals.totalQty += row.totalQty ?? 0;
  totals.okQty += row.okQty ?? 0;
  totals.ngQty += row.ngQty ?? 0;
  for (const { key } of S90D_DEFECT_COLUMNS) {
    totals.defects[key] += row.defects?.[key] ?? 0;
  }
  const proc = (totals.byProcess[row.process] ??= {
    totalQty: 0,
    ngQty: 0,
  });
  proc.totalQty += row.totalQty ?? 0;
  proc.ngQty += row.ngQty ?? 0;
}

/**
 * Gộp các bản tóm tắt ngày của MỘT mã hàng (kết quả `buildMonthDailySummariesFromManual`)
 * trong khoảng `dateKeys`. Tổng = cộng mọi công đoạn, giống dòng TOTAL của báo cáo.
 */
export function summarizeProductRange(dailySummaries, dateKeys) {
  const wanted = new Set(dateKeys);
  const byDate = new Map();
  for (const daily of dailySummaries ?? []) {
    if (daily && wanted.has(daily.dateKey)) byDate.set(daily.dateKey, daily);
  }

  const totals = createEmptyTotals();
  const daily = dateKeys.map((dateKey) => {
    const day = { dateKey, totalQty: 0, okQty: 0, ngQty: 0 };
    for (const row of byDate.get(dateKey)?.processRows ?? []) {
      addProcessRow(totals, row);
      day.totalQty += row.totalQty ?? 0;
      day.okQty += row.okQty ?? 0;
      day.ngQty += row.ngQty ?? 0;
    }
    return day;
  });

  return { ...totals, daily };
}

/** Cộng nhiều kết quả `summarizeProductRange` (cùng dãy ngày) thành một. */
export function mergeProductSummaries(summaries) {
  const merged = createEmptyTotals();
  let daily = [];
  summaries.forEach((summary, index) => {
    merged.totalQty += summary.totalQty;
    merged.okQty += summary.okQty;
    merged.ngQty += summary.ngQty;
    for (const { key } of S90D_DEFECT_COLUMNS) {
      merged.defects[key] += summary.defects[key] ?? 0;
    }
    for (const [process, value] of Object.entries(summary.byProcess)) {
      const proc = (merged.byProcess[process] ??= { totalQty: 0, ngQty: 0 });
      proc.totalQty += value.totalQty;
      proc.ngQty += value.ngQty;
    }
    daily =
      index === 0
        ? summary.daily.map((day) => ({ ...day }))
        : daily.map((day, i) => ({
            ...day,
            totalQty: day.totalQty + (summary.daily[i]?.totalQty ?? 0),
            okQty: day.okQty + (summary.daily[i]?.okQty ?? 0),
            ngQty: day.ngQty + (summary.daily[i]?.ngQty ?? 0),
          }));
  });
  return { ...merged, daily };
}

/** Loại lỗi có số lượng > 0, nhiều nhất trước. */
export function rankDefects(defects, limit = Infinity) {
  return S90D_DEFECT_COLUMNS.map((column) => ({
    ...column,
    count: defects?.[column.key] ?? 0,
  }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/**
 * Công đoạn có sản lượng, theo thứ tự dây chuyền. Một mã hàng truyền `order` riêng
 * (vd. R9J: HAIRLINE → PRESS → CNC…); gộp nhiều mã thì dùng thứ tự chung.
 */
export function orderedProcessRows(byProcess, order = PROCESS_DISPLAY_ORDER) {
  const known = order.filter((p) => byProcess?.[p]);
  const extra = Object.keys(byProcess ?? {}).filter((p) => !order.includes(p));
  return [...known, ...extra]
    .map((process) => ({ process, ...byProcess[process] }))
    .filter((row) => row.totalQty > 0 || row.ngQty > 0);
}
