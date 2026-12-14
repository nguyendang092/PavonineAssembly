import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { loadXLSX } from "@/utils/excelLibs";

/** Nạp khi đọc / xuất file (xem `loadXLSX`). */
let XLSX;
import { useTranslation } from "react-i18next";
import { ref, update, get } from "firebase/database";
import { db } from "@/services/firebase";
import { useUserIdentity } from "@/contexts/UserContext";
import { logUserAction } from "@/utils/userLog";
import { uploadNgFaultyExcel } from "../../ngWorkplaceUpload";
import {
  hydrateChartOrder,
  persistChartOrder,
  applySavedKeyOrder,
  moveKeyBefore,
} from "@/utils/chartOrderStorage";
import { barSnapshotToRows, sanitizeFirebaseKey } from "../lib/barFirebase";
import { buildWeekDataFromRows } from "../lib/processExcelData";
import { buildChartFromWeekRows } from "../lib/buildChartFromWeekRows";
import { dayNormalTotal, dayNGTotal, formatDayLabelShort } from "../lib/dayTotals";
import { getCurrentWeekNumber } from "../lib/constants";
import { DEFAULT_WORKPLACE_PRODUCTION_PATHS } from "../workplaceProductionPaths";
import { toast } from "@/components/ui/toast";
import {
  buildWorkplaceAreaMetrics,
  resolveWorkplaceAreaTheme,
  resolveWorkplaceNgLineTheme,
} from "../lib/workplaceAreaTheme";

/**
 * State + effects + handlers sản lượng workplace — logic giữ nguyên WorkplaceDashboard.
 * @param {import("../workplaceProductionPaths").WorkplaceProductionPaths} [pathsConfig]
 */
export function useWorkplaceProductionDashboard(
  pathsConfig = DEFAULT_WORKPLACE_PRODUCTION_PATHS,
) {
  const { user } = useUserIdentity();
  const { t } = useTranslation();
  const userEmailKey = useMemo(
    () => user?.email?.trim().toLowerCase() || "anonymous",
    [user?.email],
  );

  const [workplaceAreaOrder, setWorkplaceAreaOrder] = useState([]);
  const [workplaceDragOverArea, setWorkplaceDragOverArea] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalArea, setModalArea] = useState("");
  const [weekData, setWeekData] = useState({});
  const [selectedWeek, setSelectedWeek] = useState("");
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [chartData, setChartData] = useState(null);
  const [dataMap, setDataMap] = useState({});
  const [isReadingTotalFile, setIsReadingTotalFile] = useState(false);
  const [isReadingDetailFile, setIsReadingDetailFile] = useState(false);
  const [isUploadingTotal, setIsUploadingTotal] = useState(false);
  const [isUploadingDetail, setIsUploadingDetail] = useState(false);
  const [isUploadingNgFaulty, setIsUploadingNgFaulty] = useState(false);
  const totalFileInputRef = useRef(null);
  const detailFileInputRef = useRef(null);
  const ngFaultyFileInputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const order = await hydrateChartOrder(
        userEmailKey,
        pathsConfig.chartOrderKind,
      );
      if (!cancelled) setWorkplaceAreaOrder(order);
    })();
    return () => {
      cancelled = true;
    };
  }, [userEmailKey, pathsConfig.chartOrderKind]);

  const processExcelData = useCallback((data, filterYear) => {
    const { grouped, selectedWeekKey } = buildWeekDataFromRows(data, filterYear);
    setWeekData(grouped);
    setSelectedWeek(selectedWeekKey);
  }, []);

  useEffect(() => {
    const loadDataFromFirebase = async () => {
      try {
        const barRef = ref(db, pathsConfig.barRoot);
        const snapshot = await get(barRef);
        if (!snapshot.exists()) {
          return;
        }
        const barData = snapshot.val();
        const rows = barSnapshotToRows(barData);
        processExcelData(rows, selectedYear);
      } catch (error) {
        console.error("Lỗi load dữ liệu Firebase:", error);
        toast.error("Lỗi load dữ liệu Firebase: " + error.message);
      }
    };
    loadDataFromFirebase();
  }, [selectedYear, processExcelData, pathsConfig.barRoot]);

  const openDetailModal = useCallback(
    (area) => {
      setModalArea(area || chartData?.areas?.[0] || "Assembly");
      setIsModalOpen(true);
    },
    [chartData?.areas],
  );

  const closeDetailModal = useCallback(() => setIsModalOpen(false), []);

  const uploadToFirebase = useCallback(
    async (data) => {
      if (isUploadingTotal) return;
      setIsUploadingTotal(true);

      try {
        if (user && user.email) {
          await logUserAction(
            user.email,
            "upload_total_output",
            `Upload tổng sản lượng tuần ${selectedWeek}`,
          );
        }

        const chunkSize = 500;

        for (let i = 0; i < data.length; i += chunkSize) {
          await new Promise((resolve) => setTimeout(resolve, 0));

          const chunk = data.slice(i, i + chunkSize);
          const updates = {};

          chunk.forEach((row) => {
            const {
              Week,
              WorkplaceName,
              ReworkorNot,
              time_monthday,
              WorkingLight,
              Total_Good,
              Total_NG,
            } = row;

            if (
              !Week ||
              !WorkplaceName ||
              !ReworkorNot ||
              !time_monthday ||
              !WorkingLight
            ) {
              return;
            }

            const safeWorkplaceName = sanitizeFirebaseKey(WorkplaceName);
            const pathGood = `${pathsConfig.barRoot}/${safeWorkplaceName}/${Week}/${ReworkorNot}/${time_monthday}/${WorkingLight}/Total_Good`;
            const pathNG = `${pathsConfig.barRoot}/${safeWorkplaceName}/${Week}/${ReworkorNot}/${time_monthday}/${WorkingLight}/Total_NG`;
            updates[pathGood] = Number(Total_Good) || 0;
            updates[pathNG] = Number(Total_NG) || 0;
          });

          if (Object.keys(updates).length > 0) {
            await update(ref(db), updates);
          }
        }
      } finally {
        setIsUploadingTotal(false);
      }
    },
    [isUploadingTotal, selectedWeek, user, pathsConfig.barRoot],
  );

  const handleFileUpload = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (isReadingTotalFile || isUploadingTotal) return;

      setIsReadingTotalFile(true);
      try {
        const data = await file.arrayBuffer();
        XLSX = await loadXLSX();
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames?.[0];
        if (!sheetName) {
          throw new Error("File Excel không có sheet");
        }

        const sheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(sheet);
        processExcelData(jsonData, selectedYear);
        await uploadToFirebase(jsonData);
        toast.success(t("workplaceChart.uploadSuccess"));
      } catch (err) {
        toast.error(
          t("workplaceChart.uploadError") + (err?.message || "Không thể xử lý file"),
        );
      } finally {
        setIsReadingTotalFile(false);
        if (e.target) e.target.value = "";
      }
    },
    [
      isReadingTotalFile,
      isUploadingTotal,
      processExcelData,
      selectedYear,
      uploadToFirebase,
      t,
    ],
  );

  const persistDetailRowsToFirebase = useCallback(
    async (rows) => {
      if (isUploadingDetail) return;
      if (!rows?.length) {
        throw new Error("File Excel không có dữ liệu");
      }

      setIsUploadingDetail(true);

      try {
        const chunkSize = 500;
        let hasValidData = false;

        for (let i = 0; i < rows.length; i += chunkSize) {
          await new Promise((resolve) => setTimeout(resolve, 0));

          const chunk = rows.slice(i, i + chunkSize);
          const updates = {};

          chunk.forEach((row, index) => {
            const model = row["ItemCode"];
            const area = row["WorkplaceName"];
            const week = row["Week"];
            const date = row["ProductionEfficiencyDate"];
            const total = row["GoodProductEfficiency"];

            if (!model || !area || !week || !date) {
              console.warn(`⚠️ Bỏ qua dòng ${i + index + 2}: thiếu dữ liệu`, {
                model,
                area,
                week,
                date,
              });
              return;
            }

            const safeArea = sanitizeFirebaseKey(area);
            const safeModel = sanitizeFirebaseKey(model);
            const path = `${pathsConfig.detailsRoot}/${safeArea}/${week}/${safeModel}/${date}`;
            const totalValue = Number(total);
            updates[path] = Number.isNaN(totalValue) ? 0 : totalValue;
            hasValidData = true;
          });

          if (Object.keys(updates).length > 0) {
            await update(ref(db), updates);
          }
        }

        if (!hasValidData) {
          throw new Error("Không có dữ liệu hợp lệ để upload");
        }

        if (user && user.email) {
          await logUserAction(
            user.email,
            "upload_detail_output",
            `Upload chi tiết sản lượng tuần ${selectedWeek}`,
          );
        }
      } finally {
        setIsUploadingDetail(false);
      }
    },
    [isUploadingDetail, selectedWeek, user, pathsConfig.detailsRoot],
  );

  const handleDetailUpload = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (isReadingDetailFile || isUploadingDetail) return;

      setIsReadingDetailFile(true);
      try {
        const data = await file.arrayBuffer();
        XLSX = await loadXLSX();
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames?.[0];
        if (!sheetName) {
          throw new Error("File Excel không có sheet");
        }

        const sheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(sheet);
        await persistDetailRowsToFirebase(jsonData);
        toast.success(t("workplaceChart.uploadSuccess"));
      } catch (err) {
        toast.error(
          t("workplaceChart.uploadError") + (err?.message || "Không thể xử lý file"),
        );
      } finally {
        setIsReadingDetailFile(false);
        if (e.target) e.target.value = "";
      }
    },
    [isReadingDetailFile, isUploadingDetail, persistDetailRowsToFirebase, t],
  );

  const handleNgFaultyFileUpload = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (isUploadingNgFaulty) return;

      try {
        await uploadNgFaultyExcel(file, {
          db,
          user,
          logUserAction,
          onLoading: setIsUploadingNgFaulty,
          ngRoot: pathsConfig.ngRoot,
        });
      } catch {
        // uploadNgFaultyExcel đã hiển thị alert lỗi
      } finally {
        if (e.target) e.target.value = "";
      }
    },
    [isUploadingNgFaulty, user, pathsConfig.ngRoot],
  );

  useEffect(() => {
    const { chartData: nextChart, dataMap: nextMap } = buildChartFromWeekRows(
      selectedWeek,
      weekData,
    );
    setChartData(nextChart);
    setDataMap(nextMap);
  }, [selectedWeek, weekData]);

  const dashboardStats = useMemo(() => {
    if (!chartData?.labels?.length || !Object.keys(dataMap).length) {
      return {
        totalGood: 0,
        totalNG: 0,
        grandTotal: 0,
        areaCount: 0,
        dayCount: 0,
      };
    }
    let totalNormal = 0;
    let totalNGSum = 0;
    Object.entries(dataMap).forEach(([area, dayArr]) => {
      chartData.labels.forEach((_label, idx) => {
        totalNormal += dayNormalTotal(area, dayArr, idx);
        totalNGSum += dayNGTotal(area, dayArr, idx);
      });
    });
    return {
      totalGood: totalNormal,
      totalNG: totalNGSum,
      grandTotal: totalNormal + totalNGSum,
      areaCount: Object.keys(dataMap).length,
      dayCount: chartData.labels.length,
    };
  }, [chartData, dataMap]);

  const weekMeta = useMemo(() => {
    if (!selectedWeek) return { weekNum: "", year: "" };
    const [w, y] = selectedWeek.split("_");
    return { weekNum: w, year: y };
  }, [selectedWeek]);

  const areaMetricsByArea = useMemo(
    () =>
      buildWorkplaceAreaMetrics(
        chartData,
        dataMap,
        dayNormalTotal,
        dayNGTotal,
        formatDayLabelShort,
      ),
    [chartData, dataMap],
  );

  /**
   * Dữ liệu biểu đồ combo theo khu vực (Recharts): cột = hàng đạt, đường = NG.
   * Mỗi khu vực: `{ rows: [{ label, good, ng }], barColor, lineColor, barLabel, lineLabel }`.
   */
  const areaComboDataByArea = useMemo(() => {
    if (!chartData?.labels?.length || !chartData?.areas?.length) return {};
    const ngLine = resolveWorkplaceNgLineTheme();
    const barLabel = t("workplaceChart.comboBarLabel");
    const lineLabel = t("workplaceChart.comboLineLabel");
    const out = {};
    chartData.areas.forEach((area) => {
      const dayArr = dataMap[area];
      const theme = resolveWorkplaceAreaTheme(area);
      out[area] = {
        rows: chartData.labels.map((label, idx) => ({
          label: formatDayLabelShort(label),
          good: dayNormalTotal(area, dayArr, idx),
          ng: dayNGTotal(area, dayArr, idx),
        })),
        barColor: theme.bar,
        lineColor: ngLine.color,
        barLabel,
        lineLabel,
      };
    });
    return out;
  }, [chartData, dataMap, t]);

  const chartAreasOrdered = useMemo(() => {
    if (!chartData?.areas?.length) return [];
    return applySavedKeyOrder(
      chartData.areas,
      workplaceAreaOrder,
      (a, b) =>
        String(a).localeCompare(String(b), undefined, { sensitivity: "base" }),
    );
  }, [chartData?.areas, workplaceAreaOrder]);

  const handleWorkplaceAreaReorder = useCallback(
    (fromArea, toArea) => {
      if (!fromArea || !toArea || fromArea === toArea) return;
      const base = chartData?.areas || [];
      const ordered = applySavedKeyOrder(
        base,
        workplaceAreaOrder,
        (a, b) =>
          String(a).localeCompare(String(b), undefined, { sensitivity: "base" }),
      );
      const next = moveKeyBefore(ordered, fromArea, toArea);
      setWorkplaceAreaOrder(next);
      void persistChartOrder(
        userEmailKey,
        pathsConfig.chartOrderKind,
        next,
      );
    },
    [chartData?.areas, workplaceAreaOrder, userEmailKey, pathsConfig.chartOrderKind],
  );

  return {
    t,
    user,
    workplaceDragOverArea,
    setWorkplaceDragOverArea,
    isModalOpen,
    modalArea,
    closeDetailModal,
    weekData,
    selectedWeek,
    setSelectedWeek,
    selectedYear,
    setSelectedYear,
    chartData,
    dataMap,
    isReadingTotalFile,
    isReadingDetailFile,
    isUploadingTotal,
    isUploadingDetail,
    isUploadingNgFaulty,
    totalFileInputRef,
    detailFileInputRef,
    ngFaultyFileInputRef,
    handleFileUpload,
    handleDetailUpload,
    handleNgFaultyFileUpload,
    openDetailModal,
    dashboardStats,
    weekMeta,
    areaComboDataByArea,
    areaMetricsByArea,
    chartAreasOrdered,
    handleWorkplaceAreaReorder,
    getCurrentWeekNumber,
  };
}
