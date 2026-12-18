import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
} from "react";
import {
  CHART_ORDER_KIND,
  persistChartOrder,
  applyOrderToAttendanceRows,
} from "@/utils/chartOrderStorage";
import {
  normalizeTextValue,
  getAttendanceComboFlagsCached,
} from "./attendanceComboStats";
import {
  COMBO_CHART_METRIC_KEYS,
  attendanceProductionDeptMatchKey,
  applyProductionStatsRowOrder,
  createEmptyComboMetricCounts,
  resolveComboChartDepartmentLabel,
} from "./attendanceComboChartConfig";

/**
 * Dữ liệu + hiệu ứng lazy cho modal biểu đồ combo (tách khỏi AttendanceList).
 */
export function useAttendanceComboChart({
  deferredFilteredEmployees,
  comboDashboardGroup,
  comboProductionDeptOrder,
  setComboProductionDeptOrder,
  comboChartDeptOrder,
  userEmailKey,
  showComboChartModal,
  comboChartBodyReady,
  setComboChartBodyReady,
  setComboChartCardsVisibleCount,
  comboStatDetailKey,
  setComboStatDetailKey,
  normalizeDepartment,
  tl,
  tlComboStat,
}) {
  const comboProductionDeptCatalog = useMemo(() => {
    if (!showComboChartModal) return [];
    const byMk = new Map();
    for (const emp of deferredFilteredEmployees) {
      const label = normalizeTextValue(emp.boPhan);
      if (!label) continue;
      const mk = attendanceProductionDeptMatchKey(
        normalizeDepartment,
        emp.boPhan,
      );
      if (!mk) continue;
      if (!byMk.has(mk)) byMk.set(mk, { matchKey: mk, label });
    }
    return Array.from(byMk.values()).sort((a, b) =>
      a.label.localeCompare(b.label, "vi", { sensitivity: "base" }),
    );
  }, [deferredFilteredEmployees, normalizeDepartment, showComboChartModal]);

  const deferredFilteredForComboStats = useMemo(() => {
    if (!showComboChartModal) return [];
    if (comboDashboardGroup !== "production") return deferredFilteredEmployees;
    const catalogKeys = new Set(
      comboProductionDeptCatalog.map((c) => c.matchKey),
    );
    if (comboProductionDeptOrder.length === 0) {
      return deferredFilteredEmployees.filter((emp) => {
        const mk = attendanceProductionDeptMatchKey(
          normalizeDepartment,
          emp.boPhan,
        );
        return mk && catalogKeys.has(mk);
      });
    }
    const allow = new Set(comboProductionDeptOrder);
    return deferredFilteredEmployees.filter((emp) => {
      const mk = attendanceProductionDeptMatchKey(
        normalizeDepartment,
        emp.boPhan,
      );
      return mk && allow.has(mk);
    });
  }, [
    deferredFilteredEmployees,
    comboDashboardGroup,
    comboProductionDeptOrder,
    comboProductionDeptCatalog,
    normalizeDepartment,
    showComboChartModal,
  ]);

  const effectiveProductionDeptOrderForSort = useMemo(() => {
    if (!showComboChartModal) return [];
    return comboProductionDeptOrder.length > 0
      ? comboProductionDeptOrder
      : comboProductionDeptCatalog.map((c) => c.matchKey);
  }, [
    comboProductionDeptOrder,
    comboProductionDeptCatalog,
    showComboChartModal,
  ]);

  const comboProductionDeptRankByMk = useMemo(() => {
    if (!showComboChartModal) return new Map();
    const m = new Map();
    effectiveProductionDeptOrderForSort.forEach((mk, i) => {
      m.set(mk, i + 1);
    });
    return m;
  }, [effectiveProductionDeptOrderForSort, showComboChartModal]);

  const getComboProductionDeptChartRank = useCallback(
    (departmentLabel) => {
      const mk = attendanceProductionDeptMatchKey(
        normalizeDepartment,
        departmentLabel,
      );
      if (!mk) return null;
      return comboProductionDeptRankByMk.get(mk) ?? null;
    },
    [comboProductionDeptRankByMk, normalizeDepartment],
  );

  const persistComboProductionDeptOrder = useCallback(
    (keys) => {
      const list = Array.isArray(keys)
        ? keys.filter((x) => typeof x === "string")
        : [];
      setComboProductionDeptOrder(list);
      void persistChartOrder(
        userEmailKey,
        CHART_ORDER_KIND.COMBO_PRODUCTION_DEPT_ORDER,
        list,
      );
    },
    [userEmailKey, setComboProductionDeptOrder],
  );

  const comboChartData = useMemo(() => {
    if (!showComboChartModal) return [];
    const map = new Map();
    const unknownLabel = tl("unknownDepartment", "Chưa phân bộ phận");
    deferredFilteredForComboStats.forEach((emp) => {
      const flags = getAttendanceComboFlagsCached(emp);
      const department = resolveComboChartDepartmentLabel(
        normalizeDepartment,
        emp.boPhan,
        unknownLabel,
      );
      const row = map.get(department) || {
        department,
        total: 0,
        ...createEmptyComboMetricCounts(),
      };
      row.total += 1;
      for (const k of COMBO_CHART_METRIC_KEYS) {
        if (flags[k]) row[k] += 1;
      }
      map.set(department, row);
    });

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [deferredFilteredForComboStats, normalizeDepartment, tl, showComboChartModal]);

  const comboChartDataOrdered = useMemo(() => {
    if (!showComboChartModal) return [];
    if (comboDashboardGroup !== "production") {
      return applyOrderToAttendanceRows(comboChartData, comboChartDeptOrder);
    }
    return applyProductionStatsRowOrder(
      comboChartData,
      effectiveProductionDeptOrderForSort,
      normalizeDepartment,
    );
  }, [
    comboChartData,
    comboChartDeptOrder,
    comboDashboardGroup,
    effectiveProductionDeptOrderForSort,
    normalizeDepartment,
    showComboChartModal,
  ]);

  const comboDashboardStats = useMemo(() => {
    const stats = { total: 0, ...createEmptyComboMetricCounts() };
    if (!showComboChartModal) return stats;
    for (const row of comboChartData) {
      stats.total += row.total;
      for (const k of COMBO_CHART_METRIC_KEYS) {
        stats[k] += row[k];
      }
    }
    return stats;
  }, [comboChartData, showComboChartModal]);

  /**
   * Thẻ / bảng bộ phận giờ là HTML nhẹ (không còn biểu đồ SVG) → hiện hết một lần.
   * Bỏ cơ chế nạp theo đợt: bộ đếm đợt từng bị ghi đè về 0 khi đổi Sản xuất ↔ Nhân sự
   * (thứ tự useEffect / useLayoutEffect trong cùng commit) và màn kẹt ở «Đang tải thêm…».
   */
  const comboChartRowsVisible = comboChartDataOrdered;

  const comboStatDetailEmployees = useMemo(() => {
    if (!showComboChartModal || !comboStatDetailKey) return [];
    const list = deferredFilteredForComboStats;
    if (comboStatDetailKey === "total") return list;
    const out = [];
    for (const emp of list) {
      const flags = getAttendanceComboFlagsCached(emp);
      if (flags[comboStatDetailKey]) out.push(emp);
    }
    return out;
  }, [
    deferredFilteredForComboStats,
    showComboChartModal,
    comboStatDetailKey,
  ]);

  const comboStatLabelByKey = useMemo(() => {
    const fromKeys = Object.fromEntries(
      COMBO_CHART_METRIC_KEYS.map((k) => [k, tlComboStat(k)]),
    );
    return {
      total: tl("totalEmployees", "Tổng số nhân viên"),
      ...fromKeys,
    };
  }, [tl, tlComboStat]);

  useEffect(() => {
    if (!showComboChartModal) {
      setComboStatDetailKey(null);
      setComboChartBodyReady(false);
      setComboChartCardsVisibleCount(0);
      return;
    }
    // Bảng bộ phận là HTML nhẹ → hiện ngay, không cần chờ 2 frame như khi còn vẽ
    // biểu đồ SVG (đợi rAF còn làm kẹt khung chờ nếu tab đang ẩn).
    // KHÔNG đặt lại số thẻ về 0 ở đây: effect này chạy SAU useLayoutEffect nạp thẻ bên dưới
    // trong cùng một lần commit, nên khi đổi Sản xuất ↔ Nhân sự nó ghi đè số thẻ vừa nạp về 0
    // và màn kẹt ở «Đang tải thêm biểu đồ…». Việc nạp lại theo dữ liệu mới do useLayoutEffect lo.
    setComboChartBodyReady(true);
    return undefined;
  }, [
    showComboChartModal,
    setComboStatDetailKey,
    setComboChartBodyReady,
    setComboChartCardsVisibleCount,
  ]);

  // Giữ `comboChartCardsVisibleCount` khớp tổng (prop cũ còn được truyền xuống) — chỉ để đọc,
  // không còn điều khiển việc hiện thẻ.
  useLayoutEffect(() => {
    if (!showComboChartModal) return;
    setComboChartCardsVisibleCount(comboChartDataOrdered.length);
  }, [showComboChartModal, comboChartDataOrdered, setComboChartCardsVisibleCount]);

  useEffect(() => {
    if (!showComboChartModal) return;
    const html = document.documentElement;
    const body = document.body;
    const mainScroll = document.getElementById("app-main-scroll");
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevMainOverflow = mainScroll?.style.overflow ?? "";
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    if (mainScroll) mainScroll.style.overflow = "hidden";
    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      if (mainScroll) mainScroll.style.overflow = prevMainOverflow;
    };
  }, [showComboChartModal]);

  useEffect(() => {
    if (!comboStatDetailKey) return;
    const onKey = (e) => {
      if (e.key === "Escape") setComboStatDetailKey(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [comboStatDetailKey, setComboStatDetailKey]);

  useEffect(() => {
    if (!showComboChartModal || !comboStatDetailKey) return;
    const s = comboDashboardStats;
    const key = comboStatDetailKey;
    const n =
      key === "total"
        ? s.total
        : Object.prototype.hasOwnProperty.call(s, key)
          ? s[key]
          : -1;
    if (n === 0) setComboStatDetailKey(null);
  }, [
    showComboChartModal,
    comboStatDetailKey,
    comboDashboardStats,
    setComboStatDetailKey,
  ]);

  return {
    comboProductionDeptCatalog,
    getComboProductionDeptChartRank,
    persistComboProductionDeptOrder,
    comboChartData,
    comboChartDataOrdered,
    comboDashboardStats,
    comboChartRowsVisible,
    comboStatDetailEmployees,
    comboStatLabelByKey,
  };
}
