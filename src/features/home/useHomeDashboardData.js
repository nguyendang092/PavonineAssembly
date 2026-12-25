import { useCallback, useEffect, useMemo, useState } from "react";
import {
  db,
  endAt,
  get,
  orderByKey,
  query,
  ref,
  set,
  startAt,
} from "@/services/firebase";
import {
  R9J_PRODUCTION_REPORT_CONFIG,
  S90D_PRODUCTION_REPORT_CONFIG,
  S95H_PRODUCTION_REPORT_CONFIG,
} from "@/features/productionReport/productionReportConfigs";
import { manualEntryConfigFromReportConfig } from "@/features/productionReport/core/lib/s90dManualEntryReportConfig";
import { normalizeManualStore } from "@/features/productionReport/core/lib/s90dManualEntries";
import { buildMonthDailySummariesFromManual } from "@/features/productionReport/core/lib/buildS90dFromManual";
import { parseManualEntriesSnapshot } from "@/features/productionReport/manualEntriesFirebase";
import { monthKeyToDateRange } from "@/features/productionReport/manualEntriesMonthUtils";
import {
  buildHomeSummaryNode,
  expandHomeSummaryDays,
  homeSummaryRoot,
  isHomeSummaryFresh,
} from "@/features/productionReport/homeSummary";
import {
  buildRangeDateKeys,
  mergeProductSummaries,
  monthKeysForDateKeys,
  summarizeProductRange,
} from "./homeDashboardData";

/** Ba báo cáo hiện trên trang chủ. `color` đã kiểm phân biệt được trên nền tối (kể cả mù màu). */
export const HOME_DASHBOARD_PRODUCTS = Object.freeze(
  [
    {
      id: "s90d",
      code: "S90D",
      path: "/s90d-production-report",
      color: "#3b8cf0",
      reportConfig: S90D_PRODUCTION_REPORT_CONFIG,
    },
    {
      id: "s95h",
      code: "S95H",
      path: "/s95h-production-report",
      color: "#10a898",
      reportConfig: S95H_PRODUCTION_REPORT_CONFIG,
    },
    {
      id: "r9j",
      code: "R9J",
      path: "/r9j-production-report",
      color: "#a878f5",
      reportConfig: R9J_PRODUCTION_REPORT_CONFIG,
    },
  ].map((product) => ({
    ...product,
    manualEntryConfig: manualEntryConfigFromReportConfig(product.reportConfig),
  })),
);

/** Báo cáo tải lỗi / chưa tải: không có ngày nào. */
const EMPTY_DAILIES = [];

/** Số ngày xử lý trong một lượt trước khi nhường luồng chính (giữ mỗi tác vụ ngắn). */
const DAYS_PER_SLICE = 6;

/** Nhường luồng chính một nhịp để trình duyệt vẽ / nhận thao tác giữa các lượt tính. */
function yieldToMain() {
  if (typeof globalThis.scheduler?.yield === "function") {
    return globalThis.scheduler.yield();
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** `{firebaseRoot}/_meta/months` → `{ "yyyy-MM": checksum }`; lỗi đọc thì rỗng. */
async function readMonthChecksums(firebaseRoot) {
  try {
    const snap = await get(ref(db, `${firebaseRoot}/_meta/months`));
    const out = {};
    for (const [monthKey, payload] of Object.entries(snap.val() ?? {})) {
      if (payload?.checksum) out[monthKey] = payload.checksum;
    }
    return out;
  } catch {
    return {};
  }
}

/** Bản tóm tắt các tháng `[firstMonth, lastMonth]` (xem `homeSummary.js`); lỗi đọc thì rỗng. */
async function readSummaryMonths(firebaseRoot, firstMonth, lastMonth) {
  try {
    const snap = await get(
      query(
        ref(db, homeSummaryRoot(firebaseRoot)),
        orderByKey(),
        startAt(firstMonth),
        endAt(lastMonth),
      ),
    );
    return snap.val() ?? {};
  } catch {
    return {};
  }
}

/** Đọc dữ liệu nhập tay đầy đủ của `[start, end]` (bỏ `_meta`). */
async function readRawRange(firebaseRoot, start, end) {
  const snapshot = await get(
    query(ref(db, firebaseRoot), orderByKey(), startAt(start), endAt(end)),
  );
  return parseManualEntriesSnapshot(snapshot.val());
}

/**
 * Chuẩn hoá + tóm tắt từng ngày của `dateKeys`. Mỗi ngày độc lập nên chia lượt
 * `DAYS_PER_SLICE` ngày, nhường luồng giữa các lượt — kết quả giống tính một lần, nhưng
 * trang không bị đứng hình khi tính.
 */
async function summarizeRawDays(raw, dateKeys, manualEntryConfig) {
  const store = {};
  for (let i = 0; i < dateKeys.length; i += DAYS_PER_SLICE) {
    const part = {};
    for (const dateKey of dateKeys.slice(i, i + DAYS_PER_SLICE)) {
      if (raw[dateKey] !== undefined) part[dateKey] = raw[dateKey];
    }
    Object.assign(store, normalizeManualStore(part, manualEntryConfig));
    await yieldToMain();
  }
  const dailies = [];
  for (let i = 0; i < dateKeys.length; i += DAYS_PER_SLICE) {
    dailies.push(
      ...buildMonthDailySummariesFromManual({
        store,
        dateKeys: dateKeys.slice(i, i + DAYS_PER_SLICE),
        manualEntryConfig,
      }),
    );
    await yieldToMain();
  }
  return dailies;
}

/**
 * Tháng chưa có tóm tắt dùng được → đọc dữ liệu đầy đủ.
 * - Có checksum tháng: đọc trọn tháng, tính, rồi ghi bù tóm tắt (chỉ khi checksum không đổi
 *   trong lúc đọc — tức không ai lưu chen giữa) để lần sau chỉ đọc bản nhỏ.
 * - Không có checksum (vừa ghi đè cả gốc…): chỉ đọc phần tháng nằm trong cửa sổ, như cũ.
 */
async function summarizeMonthFromRaw(product, monthKey, checksum, window) {
  const { firebaseRoot } = product.reportConfig;
  const range = monthKeyToDateRange(monthKey);
  if (!checksum) {
    const start = window.start > range.start ? window.start : range.start;
    const end = window.end < range.end ? window.end : range.end;
    const raw = await readRawRange(firebaseRoot, start, end);
    const keys = window.keys.filter((key) => key >= start && key <= end);
    return summarizeRawDays(raw, keys, product.manualEntryConfig);
  }

  const raw = await readRawRange(firebaseRoot, range.start, range.end);
  const monthKeysInData = Object.keys(raw)
    .filter((key) => key.startsWith(`${monthKey}-`))
    .sort();
  const dailies = await summarizeRawDays(
    raw,
    monthKeysInData,
    product.manualEntryConfig,
  );

  readMonthChecksums(firebaseRoot)
    .then((latest) => {
      if (latest[monthKey] !== checksum) return null;
      return set(
        ref(db, `${homeSummaryRoot(firebaseRoot)}/${monthKey}`),
        buildHomeSummaryNode(dailies, checksum),
      );
    })
    .catch(() => {});
  return dailies;
}

/**
 * Tóm tắt từng ngày của một báo cáo trong cửa sổ `dateKeys`.
 * Tháng có bản tóm tắt khớp checksum → dùng luôn (vài chục KB); tháng khác → tính từ dữ
 * liệu đầy đủ (`summarizeMonthFromRaw`).
 */
async function fetchProductDailies(product, monthKeys, dateKeys) {
  const { firebaseRoot } = product.reportConfig;
  const [checksums, summaries] = await Promise.all([
    readMonthChecksums(firebaseRoot),
    readSummaryMonths(
      firebaseRoot,
      monthKeys[0],
      monthKeys[monthKeys.length - 1],
    ),
  ]);
  const window = {
    start: dateKeys[0],
    end: dateKeys[dateKeys.length - 1],
    keys: dateKeys,
  };
  const perMonth = await Promise.all(
    monthKeys.map((monthKey) => {
      const node = summaries[monthKey];
      const checksum = checksums[monthKey];
      if (isHomeSummaryFresh(node, checksum)) {
        return expandHomeSummaryDays(node.days);
      }
      return summarizeMonthFromRaw(product, monthKey, checksum, window);
    }),
  );
  return perMonth.flat();
}

/* Cache theo phiên: mỗi (báo cáo, cửa sổ ngày) chỉ đọc Firebase một lần, bấm Tải lại thì đọc lại. */
const productDailiesCache = new Map();

function fetchProductDailiesCached(product, monthKeys, dateKeys) {
  const cacheKey = `${product.reportConfig.firebaseRoot}|${dateKeys[0]}|${
    dateKeys[dateKeys.length - 1]
  }`;
  let pending = productDailiesCache.get(cacheKey);
  if (!pending) {
    pending = fetchProductDailies(product, monthKeys, dateKeys);
    pending.catch(() => productDailiesCache.delete(cacheKey));
    productDailiesCache.set(cacheKey, pending);
  }
  return pending;
}

/** Khoảng dài nhất trên trang (30 ngày) + kỳ liền trước để so sánh + 1 ngày cho tab "Hôm qua". */
const MAX_RANGE_DAYS = 30;
const LOAD_WINDOW_DAYS = MAX_RANGE_DAYS * 2 + 1;

/**
 * Số liệu trang chủ.
 *
 * Luôn tải và tính MỘT cửa sổ cố định (61 ngày đến `anchorDateKey`), không phụ thuộc tab đang
 * chọn → đổi Hôm qua / 7 ngày / 30 ngày không đọc lại Firebase, không dựng lại tóm tắt ngày,
 * chỉ cắt và cộng lại (rất nhẹ). Chỉ đổi ngày neo hoặc bấm Tải lại mới tính lại phần nặng.
 *
 * @param {{ anchorDateKey: string, rangeDays: number, endOffsetDays?: number }} options
 *   `endOffsetDays` = số ngày lùi từ ngày neo tới ngày cuối của kỳ (tab Hôm qua = 1).
 */
export function useHomeDashboardData({
  anchorDateKey,
  rangeDays,
  endOffsetDays = 0,
}) {
  const loadKeys = useMemo(
    () => buildRangeDateKeys(anchorDateKey, LOAD_WINDOW_DAYS),
    [anchorDateKey],
  );
  const monthKeys = useMemo(() => monthKeysForDateKeys(loadKeys), [loadKeys]);

  const [reloadToken, setReloadToken] = useState(0);
  const [state, setState] = useState({
    loading: true,
    dailiesByProduct: {},
    failedCodes: [],
    loadedAt: null,
  });

  useEffect(() => {
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true }));
    Promise.allSettled(
      HOME_DASHBOARD_PRODUCTS.map((product) =>
        fetchProductDailiesCached(product, monthKeys, loadKeys),
      ),
    ).then((results) => {
      if (cancelled) return;
      const dailiesByProduct = {};
      const failedCodes = [];
      results.forEach((result, index) => {
        const product = HOME_DASHBOARD_PRODUCTS[index];
        if (result.status === "fulfilled") {
          dailiesByProduct[product.id] = result.value;
        } else {
          failedCodes.push(product.code);
        }
      });
      setState({
        loading: false,
        dailiesByProduct,
        failedCodes,
        loadedAt: new Date(),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [monthKeys, loadKeys, reloadToken]);

  const reload = useCallback(() => {
    productDailiesCache.clear();
    setReloadToken((n) => n + 1);
  }, []);

  // Phần nặng (tóm tắt từng ngày) đã có sẵn lúc tải — xem `fetchProductDailies`.
  const { dailiesByProduct } = state;

  // Phần nhẹ: cắt kỳ theo tab đang chọn.
  const data = useMemo(() => {
    const days = Math.min(Math.max(1, rangeDays), MAX_RANGE_DAYS);
    const offset = Math.min(
      Math.max(0, endOffsetDays),
      LOAD_WINDOW_DAYS - days * 2,
    );
    const end = loadKeys.length - offset;
    const trendDays = Math.max(days, 7);
    const rangeKeys = loadKeys.slice(end - days, end);
    const prevKeys = loadKeys.slice(end - days * 2, end - days);
    const trendKeys = loadKeys.slice(Math.max(0, end - trendDays), end);

    const products = HOME_DASHBOARD_PRODUCTS.map((product) => {
      const dailies = dailiesByProduct[product.id] ?? EMPTY_DAILIES;
      return {
        product,
        current: summarizeProductRange(dailies, rangeKeys),
        previous: summarizeProductRange(dailies, prevKeys),
        trend: summarizeProductRange(dailies, trendKeys),
      };
    });

    return {
      products,
      current: mergeProductSummaries(products.map((p) => p.current)),
      previous: mergeProductSummaries(products.map((p) => p.previous)),
      trend: mergeProductSummaries(products.map((p) => p.trend)),
      trendKeys,
      rangeKeys,
    };
  }, [dailiesByProduct, loadKeys, rangeDays, endOffsetDays]);

  return {
    ...data,
    loading: state.loading,
    failedCodes: state.failedCodes,
    loadedAt: state.loadedAt,
    reload,
  };
}
