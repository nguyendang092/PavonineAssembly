import { useCallback, useEffect, useMemo, useState } from "react";
import {
  db,
  endAt,
  get,
  orderByKey,
  query,
  ref,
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

/* Cache theo phiên: mỗi (báo cáo, tháng) chỉ đọc Firebase một lần, bấm Tải lại thì đọc lại. */
const monthSliceCache = new Map();

/**
 * Đọc phần của tháng nằm trong cửa sổ `[fromKey, toKey]` (không đọc trọn tháng — tháng
 * xa nhất của cửa sổ 61 ngày thường chỉ cần vài ngày cuối).
 */
function fetchMonthSlice(firebaseRoot, monthKey, fromKey, toKey) {
  const range = monthKeyToDateRange(monthKey);
  const start = fromKey && fromKey > range.start ? fromKey : range.start;
  const end = toKey && toKey < range.end ? toKey : range.end;
  const cacheKey = `${firebaseRoot}|${start}|${end}`;
  let pending = monthSliceCache.get(cacheKey);
  if (!pending) {
    pending = get(
      query(ref(db, firebaseRoot), orderByKey(), startAt(start), endAt(end)),
    ).then((snapshot) => parseManualEntriesSnapshot(snapshot.val()));
    pending.catch(() => monthSliceCache.delete(cacheKey));
    monthSliceCache.set(cacheKey, pending);
  }
  return pending;
}

async function fetchProductStore(product, monthKeys, dateKeys) {
  const slices = await Promise.all(
    monthKeys.map((monthKey) =>
      fetchMonthSlice(
        product.reportConfig.firebaseRoot,
        monthKey,
        dateKeys[0],
        dateKeys[dateKeys.length - 1],
      ),
    ),
  );
  // Chỉ chuẩn hoá các ngày trong cửa sổ trang chủ (tóm tắt chỉ đọc đúng các ngày đó),
  // không chuẩn hoá trọn 3 tháng.
  const merged = Object.assign({}, ...slices);
  const raw = {};
  for (const dateKey of dateKeys) {
    if (merged[dateKey] !== undefined) raw[dateKey] = merged[dateKey];
  }
  return normalizeManualStore(raw, product.manualEntryConfig);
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
    stores: {},
    failedCodes: [],
    loadedAt: null,
  });

  useEffect(() => {
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true }));
    Promise.allSettled(
      HOME_DASHBOARD_PRODUCTS.map((product) =>
        fetchProductStore(product, monthKeys, loadKeys),
      ),
    ).then((results) => {
      if (cancelled) return;
      const stores = {};
      const failedCodes = [];
      results.forEach((result, index) => {
        const product = HOME_DASHBOARD_PRODUCTS[index];
        if (result.status === "fulfilled") stores[product.id] = result.value;
        else failedCodes.push(product.code);
      });
      setState({ loading: false, stores, failedCodes, loadedAt: new Date() });
    });
    return () => {
      cancelled = true;
    };
  }, [monthKeys, loadKeys, reloadToken]);

  const reload = useCallback(() => {
    monthSliceCache.clear();
    setReloadToken((n) => n + 1);
  }, []);

  // Phần nặng: tóm tắt từng ngày của cả cửa sổ — chỉ chạy khi dữ liệu / ngày neo đổi.
  const dailiesByProduct = useMemo(() => {
    const result = {};
    for (const product of HOME_DASHBOARD_PRODUCTS) {
      const store = state.stores[product.id];
      result[product.id] = store
        ? buildMonthDailySummariesFromManual({
            store,
            dateKeys: loadKeys,
            manualEntryConfig: product.manualEntryConfig,
          })
        : [];
    }
    return result;
  }, [state.stores, loadKeys]);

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
      const dailies = dailiesByProduct[product.id];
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
