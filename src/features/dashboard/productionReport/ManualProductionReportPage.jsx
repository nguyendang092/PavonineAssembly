import React, {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import AlertMessage from "@/components/ui/AlertMessage";
import { lazyImport } from "@/utils/lazyImport";
import S90dProcessTabPanel from "../s90d/components/S90dProcessTabPanel";
import S90dDailyTabPanel from "../s90d/components/S90dDailyTabPanel";
import { S90D_PROCESSES } from "../s90d/lib/s90dDefectColumns";
import { formatS90dMonthDisplayLabel } from "../s90d/lib/s90dDateUtils";
import { useReportT } from "./useReportTranslation";
import { useProductionReportContext } from "./ProductionReportContext";
import {
  buildExportSummarySections,
  buildVisibleProductSummarySections,
  resolveSummarySpecInputs,
} from "./productionSummarySections";
import {
  buildDaysFileSuffix,
  formatDateSelectionLabel,
  resolveEffectiveSelection,
} from "../s90d/lib/s90dDaySelection";
import { listMissingProductionProcessEntries } from "./listMissingProductionProcessEntries";
import ProductionMissingEntryNotify from "./ProductionMissingEntryNotify";
import { useTodayDateKeyLocal } from "@/hooks/useTodayDateKeyLocal";
import { useToastWhen } from "@/hooks/useToastWhen";
import "../s90d/s90dProductionReport.css";

const S90dSummaryChartModal = lazyImport(
  () => import("../s90d/components/S90dSummaryChartModal"),
);

const BASE_TABS = Object.freeze({
  TOTAL: "total",
  DAILY: "daily",
});

const STICKY_COLLAPSE_KEY = "pavonine.s90dStickyCollapsed";

function readStickyCollapsed() {
  if (typeof window === "undefined") return false;
  try {
    const stored = window.localStorage.getItem(STICKY_COLLAPSE_KEY);
    if (stored === "1") return true;
    if (stored === "0") return false;
  } catch {
    /* ignore */
  }
  return window.matchMedia("(max-width: 1023px)").matches;
}

export default function ManualProductionReportPage({
  manualEntries,
  toolbarExtra = null,
}) {
  const { t } = useTranslation();
  const rt = useReportT();
  const todayKey = useTodayDateKeyLocal();
  const { id: reportId, excelFilePrefix } = useProductionReportContext();
  const excelInputRef = useRef(null);
  const headerRef = useRef(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [stickyCollapsed, setStickyCollapsed] = useState(readStickyCollapsed);
  const [activeTab, setActiveTab] = useState(BASE_TABS.TOTAL);
  const [saveAlert, setSaveAlert] = useState({
    show: false,
    type: "success",
    message: "",
  });
  const [chartModalOpen, setChartModalOpen] = useState(false);
  const [exportingSummary, setExportingSummary] = useState(false);
  // null = tất cả ngày có số liệu; mảng = các ngày người dùng chọn trên lịch.
  const [selectedDateKeys, setSelectedDateKeys] = useState(null);
  const [summaryViewGroup, setSummaryViewGroup] = useState("");
  const [processDirty, setProcessDirty] = useState(false);
  const processSaveRef = useRef(null);
  const [entryJump, setEntryJump] = useState({ dateKey: "", token: 0 });
  const {
    loading,
    saving,
    importing,
    syncError,
    pendingSyncCount,
    processSyncRevision,
    saveProcessMonth,
    exportMonthToExcel,
    importMonthFromExcel,
    getProcessEntry,
    saveProcessDraft,
    loadProcessDraft,
    clearProcessDraft,
    monthDisplayLabel,
    monthOptions,
    selectedMonthKey,
    setSelectedMonthKey,
    monthDayKeys,
    monthDailySummaries,
    grandTotalSummary,
    hasAnyData,
    processes = S90D_PROCESSES,
    manualEntryConfig,
  } = manualEntries;

  useToastWhen(syncError);
  useToastWhen(
    pendingSyncCount > 0 && !syncError
      ? rt(
          "pendingSyncBanner",
          "Có thay đổi chờ đồng bộ Firebase khi có mạng.",
          { count: pendingSyncCount },
        )
      : "",
    "warning",
    pendingSyncCount > 0 && !syncError ? "s90d-pending-sync" : "",
  );

  // Các ngày đang chọn trên tab "Theo ngày" (mặc định: tất cả ngày có số liệu).
  const effectiveSelectedDateKeys = useMemo(
    () =>
      resolveEffectiveSelection(
        selectedDateKeys,
        monthDailySummaries
          .filter((daily) => daily.hasData)
          .map((daily) => daily.dateKey),
      ),
    [monthDailySummaries, selectedDateKeys],
  );

  const { productBoardSpecs, typeSlotSpecs, summaryViewGroups } = useMemo(
    () => resolveSummarySpecInputs(manualEntryConfig),
    [manualEntryConfig],
  );

  useEffect(() => {
    if (!summaryViewGroups.length) return;
    if (!summaryViewGroups.some((group) => group.id === summaryViewGroup)) {
      setSummaryViewGroup(summaryViewGroups[0].id);
    }
  }, [summaryViewGroup, summaryViewGroups]);

  const activeSummaryViewGroup =
    summaryViewGroups.find((group) => group.id === summaryViewGroup)?.id ??
    summaryViewGroups[0]?.id ??
    "";

  const isProcessTab = processes.includes(activeTab);
  const isSummaryTab =
    activeTab === BASE_TABS.TOTAL || activeTab === BASE_TABS.DAILY;

  const visibleProductSummarySections = useMemo(
    () =>
      buildVisibleProductSummarySections({
        typeSlotSpecs,
        productBoardSpecs,
        summaryViewGroups,
        activeSummaryViewGroup,
        monthDailySummaries,
        manualEntryConfig,
        enabled: isSummaryTab,
      }),
    [
      activeSummaryViewGroup,
      isSummaryTab,
      manualEntryConfig,
      monthDailySummaries,
      productBoardSpecs,
      summaryViewGroups,
      typeSlotSpecs,
    ],
  );

  const tabOrder = useMemo(
    () => [BASE_TABS.TOTAL, BASE_TABS.DAILY, ...processes],
    [processes],
  );

  const excelBusy = saving || importing;

  useLayoutEffect(() => {
    const node = headerRef.current;
    if (!node) return undefined;

    const syncHeight = () => {
      setHeaderHeight(node.offsetHeight);
    };

    syncHeight();
    const observer = new ResizeObserver(syncHeight);
    observer.observe(node);
    window.addEventListener("resize", syncHeight);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncHeight);
    };
  }, [
    syncError,
    isSummaryTab,
    activeTab,
    loading,
    toolbarExtra,
    summaryViewGroups,
    stickyCollapsed,
  ]);

  const toggleStickyCollapsed = useCallback(() => {
    setStickyCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STICKY_COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const handleProcessSave = useCallback(
    async (localByDate) => {
      try {
        await saveProcessMonth(activeTab, localByDate);
        setSaveAlert({
          show: true,
          type: "success",
          message: rt("saveSuccess", "✅ Lưu thành công"),
        });
      } catch {
        setSaveAlert({
          show: true,
          type: "error",
          message: rt(
            "saveFailed",
            "❌ Lưu thất bại — kiểm tra kết nối và thử lại",
          ),
        });
        throw new Error("SAVE_FAILED");
      }
    },
    [activeTab, rt, saveProcessMonth],
  );

  const handleProcessToolbarSave = useCallback(() => {
    processSaveRef.current?.();
  }, []);

  const handleExportExcel = useCallback(async () => {
    try {
      await exportMonthToExcel(isProcessTab ? activeTab : null);
      setSaveAlert({
        show: true,
        type: "success",
        message: rt("exportSuccess", "✅ Đã xuất file Excel"),
      });
    } catch {
      setSaveAlert({
        show: true,
        type: "error",
        message: rt("exportFailed", "❌ Không xuất được file Excel"),
      });
    }
  }, [activeTab, exportMonthToExcel, isProcessTab, rt]);

  const handleExportSummaryExcel = useCallback(async () => {
    const isDailyTab = activeTab === BASE_TABS.DAILY;
    setExportingSummary(true);
    try {
      // Tab Tổng → chỉ bảng tổng tháng. Tab Theo ngày → đúng các ngày đang chọn
      // + bảng tổng của các ngày đó.
      const sections = buildExportSummarySections({
        monthDailySummaries,
        grandTotalSummary,
        manualEntryConfig,
        dateKeys: isDailyTab ? effectiveSelectedDateKeys : null,
      });
      const { exportS90dSummaryToExcel } = await import(
        "../s90d/lib/s90dSummaryExcel"
      );
      const dayCount = effectiveSelectedDateKeys.length;
      const selectedLabel = formatDateSelectionLabel(effectiveSelectedDateKeys);

      await exportS90dSummaryToExcel({
        sections,
        processes,
        monthKey: selectedMonthKey,
        monthDisplayLabel,
        filePrefix: excelFilePrefix,
        includeDays: isDailyTab,
        daysSuffix: isDailyTab
          ? buildDaysFileSuffix(effectiveSelectedDateKeys)
          : "",
        totalDateLabel: isDailyTab
          ? rt("dailyRangeShort", "{{count}} ngày", { count: dayCount })
          : "",
        selectedDaysLabel: isDailyTab ? selectedLabel : "",
        showTargetCols: reportId === "s95h",
        keepCodeSlots:
          Boolean(manualEntryConfig?.usesProductSubCodes) &&
          manualEntryConfig?.codeSlotLabelPrefix === "",
        processLabel: (process) =>
          t(`areas.${process}`, { defaultValue: process }),
        labels: {
          boardTitle: rt("boardTitle", "BẢNG SẢN LƯỢNG"),
          allDaysBadge: isDailyTab
            ? rt("dailyBoardTitle", "Bảng sản lượng theo ngày")
            : rt("totalBoardTitle", "Bảng tổng hợp tháng"),
          monthTotalBanner: rt(
            "dailyRangeTotalBanner",
            "TỔNG {{count}} NGÀY ĐÃ CHỌN",
            { count: dayCount },
          ),
          metaMonthYear: rt("metaMonthYear", "Tháng/Năm"),
          metaProductCode: rt("metaProductCode", "Mã hàng"),
          metaDays: rt("metaDays", "Các ngày"),
          activeDays: rt("summaryExcelActiveDays", "Số ngày có dữ liệu"),
          totalLabel: rt("totalLabel", "TOTAL"),
          defectRateRowLabel: rt(
            "defectRateRowLabel",
            "Tỷ lệ theo tổng SL →",
          ),
          groupProductInfo: rt("groupProductInfo", "Thông tin mã hàng"),
          groupQtyYield: rt("groupQtyYield", "Số lượng & hiệu suất"),
          groupDefects: rt("groupDefects", "Chi tiết lỗi"),
          kpiTotalQty: rt("kpiTotalQty", "Tổng số lượng"),
          kpiOkQty: rt("kpiOkQty", "Số lượng đạt"),
          kpiNgQty: rt("kpiNgQty", "Số lượng NG"),
          kpiNgRate: rt("kpiNgRate", "Tỷ lệ NG"),
        },
      });
      setSaveAlert({
        show: true,
        type: "success",
        message: rt("exportSummarySuccess", "✅ Đã xuất bảng tổng hợp Excel"),
      });
    } catch (error) {
      const noData = String(error?.message) === "NO_SUMMARY_DATA";
      setSaveAlert({
        show: true,
        type: "error",
        message: noData
          ? rt(
              "exportSummaryEmpty",
              "❌ Chưa có số liệu để xuất bảng tổng hợp",
            )
          : rt("exportFailed", "❌ Không xuất được file Excel"),
      });
    } finally {
      setExportingSummary(false);
    }
  }, [
    activeTab,
    effectiveSelectedDateKeys,
    excelFilePrefix,
    grandTotalSummary,
    manualEntryConfig,
    monthDailySummaries,
    monthDisplayLabel,
    processes,
    reportId,
    rt,
    selectedMonthKey,
    t,
  ]);

  const handleExcelFileChange = useCallback(
    async (event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;

      try {
        const { importedCount } = await importMonthFromExcel(file);
        setSaveAlert({
          show: true,
          type: "success",
          message: rt("importSuccess", "✅ Đã nhập {{count}} dòng từ Excel", {
            count: importedCount,
          }),
        });
      } catch (error) {
        if (String(error?.message) === "EMPTY_IMPORT") {
          setSaveAlert({
            show: true,
            type: "error",
            message: rt(
              "importEmpty",
              "❌ File Excel không có dòng dữ liệu hợp lệ",
            ),
          });
          return;
        }
        setSaveAlert({
          show: true,
          type: "error",
          message: rt(
            "importFailed",
            "❌ Không đọc được file Excel — kiểm tra định dạng",
          ),
        });
      }
    },
    [importMonthFromExcel, rt],
  );

  const tabLabels = useMemo(
    () => ({
      [BASE_TABS.TOTAL]: rt("tabTotal", "Tổng"),
      [BASE_TABS.DAILY]: rt("tabDaily", "Theo ngày"),
      ...Object.fromEntries(
        processes.map((process) => [
          process,
          t(`areas.${process}`, { defaultValue: process }),
        ]),
      ),
    }),
    [processes, rt, t],
  );

  const missingEntries = useMemo(
    () =>
      listMissingProductionProcessEntries({
        monthDailySummaries,
        processes,
        throughDateKey: todayKey,
      }),
    [monthDailySummaries, processes, todayKey],
  );

  const handleSelectMissingEntry = useCallback((item) => {
    if (!item?.process || !item?.dateKey) return;
    setEntryJump({ dateKey: item.dateKey, token: Date.now() });
    setActiveTab(item.process);
  }, []);

  const pageSubtitle = rt("pageSubtitle", "");

  useEffect(() => {
    setSelectedDateKeys(null);
  }, [selectedMonthKey]);

  const summaryPanelProps = useMemo(
    () => ({
      monthDailySummaries,
      grandTotalSummary,
      monthDisplayLabel,
      productSections: visibleProductSummarySections,
      monthKey: selectedMonthKey,
      selectedDateKeys,
      onSelectedDateKeysChange: setSelectedDateKeys,
      manualEntryConfig,
      onExportExcel: handleExportSummaryExcel,
      exportingExcel: exportingSummary,
    }),
    [
      exportingSummary,
      grandTotalSummary,
      handleExportSummaryExcel,
      manualEntryConfig,
      monthDailySummaries,
      monthDisplayLabel,
      selectedDateKeys,
      selectedMonthKey,
      visibleProductSummarySections,
    ],
  );

  const chartSummary =
    visibleProductSummarySections?.length === 1
      ? visibleProductSummarySections[0]
      : null;

  return (
    <div
      className={`s90d-report-page${
        reportId ? ` s90d-report-page--${reportId}` : ""
      }`}
    >
      <AlertMessage
        alert={saveAlert}
        onClose={() => setSaveAlert((prev) => ({ ...prev, show: false }))}
      />
      <input
        ref={excelInputRef}
        type="file"
        accept=".xlsx,.xls"
        className="hidden"
        onChange={handleExcelFileChange}
      />

      <div
        ref={headerRef}
        className={`s90d-report-sticky dashboard-no-print${
          stickyCollapsed ? " s90d-report-sticky--collapsed" : ""
        }`}
      >
        <div className="s90d-report-header">
          <div className="s90d-report-header-lead">
            <div className="s90d-report-title-row">
              <h1 className="s90d-report-title">
                {rt("pageTitle", "Báo cáo sản lượng")}
              </h1>
              <button
                type="button"
                className="s90d-sticky-toggle"
                onClick={toggleStickyCollapsed}
                aria-expanded={!stickyCollapsed}
                aria-label={
                  stickyCollapsed
                    ? rt("expandStickyHeader", "Mở thanh báo cáo")
                    : rt("collapseStickyHeader", "Thu gọn thanh báo cáo")
                }
                title={
                  stickyCollapsed
                    ? rt("expandStickyHeader", "Mở thanh báo cáo")
                    : rt("collapseStickyHeader", "Thu gọn thanh báo cáo")
                }
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  aria-hidden
                >
                  {stickyCollapsed ? (
                    <path d="M6 15l6-6 6 6" />
                  ) : (
                    <path d="M6 9l6 6 6-6" />
                  )}
                </svg>
              </button>
            </div>
            {pageSubtitle ? (
              <p className="s90d-report-subtitle">{pageSubtitle}</p>
            ) : null}
            <p className="s90d-sticky-compact-meta">
              {formatS90dMonthDisplayLabel(selectedMonthKey)}
              <span aria-hidden> · </span>
              {tabLabels[activeTab]}
            </p>
          </div>

          <div className="s90d-toolbar">
            <div className="s90d-toolbar-filters">
              {toolbarExtra}
              <label className="s90d-toolbar-field">
                <span className="s90d-toolbar-field-label">
                  {rt("monthYearFilter", "Tháng/Năm")}
                </span>
                <select
                  value={selectedMonthKey}
                  onChange={(e) => setSelectedMonthKey(e.target.value)}
                >
                  {monthOptions.map((monthKey) => (
                    <option key={monthKey} value={monthKey}>
                      {formatS90dMonthDisplayLabel(monthKey)}
                    </option>
                  ))}
                </select>
              </label>
              {(isSummaryTab || isProcessTab) &&
              summaryViewGroups.length >= 2 ? (
                <div className="s90d-toolbar-field">
                  <span className="s90d-toolbar-field-label">
                    {rt("summaryViewLabel", "Loại xem")}
                  </span>
                  <div
                    className="s90d-view-toggle"
                    role="group"
                    aria-label={rt("summaryViewLabel", "Loại xem")}
                  >
                    {summaryViewGroups.map((group) => {
                      const selected = activeSummaryViewGroup === group.id;
                      const label = rt(`summaryView_${group.id}`, group.label);
                      return (
                        <button
                          key={group.id}
                          type="button"
                          aria-pressed={selected}
                          className={`s90d-view-toggle-btn${
                            selected ? " s90d-view-toggle-btn--active" : ""
                          }`}
                          onClick={() => setSummaryViewGroup(group.id)}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="s90d-toolbar-actions">
              <span className="s90d-toolbar-field-label s90d-toolbar-actions-label">
                {rt("toolbarActions", "Thao tác")}
              </span>
              <div className="s90d-toolbar-actions-row">
                <ProductionMissingEntryNotify
                  missing={missingEntries}
                  processLabels={tabLabels}
                  onSelect={handleSelectMissingEntry}
                  rt={rt}
                />
                <button
                  type="button"
                  className="s90d-excel-btn"
                  disabled={loading || excelBusy}
                  onClick={handleExportExcel}
                >
                  {rt("exportExcel", "Xuất Excel")}
                </button>
                <button
                  type="button"
                  className="s90d-excel-btn s90d-excel-btn--import"
                  disabled={loading || excelBusy}
                  onClick={() => excelInputRef.current?.click()}
                >
                  {importing
                    ? rt("importingExcel", "Đang nhập…")
                    : rt("importExcel", "Nhập Excel")}
                </button>

                {activeTab === BASE_TABS.TOTAL ? (
                  <button
                    type="button"
                    className="s90d-excel-btn s90d-excel-btn--summary"
                    disabled={
                      loading || excelBusy || exportingSummary || !hasAnyData
                    }
                    onClick={handleExportSummaryExcel}
                  >
                    {exportingSummary
                      ? rt("exportingSummaryExcel", "Đang xuất…")
                      : rt("exportSummaryExcel", "Xuất bảng tổng hợp")}
                  </button>
                ) : null}

                {isSummaryTab ? (
                  <button
                    type="button"
                    className="s90d-chart-btn"
                    disabled={loading || !hasAnyData}
                    onClick={() => setChartModalOpen(true)}
                  >
                    {rt("viewChart", "Xem biểu đồ")}
                  </button>
                ) : null}

                {isProcessTab ? (
                  <button
                    type="button"
                    className={`s90d-save-btn${
                      processDirty ? " s90d-save-btn--dirty" : ""
                    }`}
                    disabled={!processDirty || saving || loading}
                    onClick={handleProcessToolbarSave}
                  >
                    {saving
                      ? rt("savingManual", "Đang lưu…")
                      : rt("saveManual", "Lưu")}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <div
          className="s90d-tabs"
          role="tablist"
          aria-label={rt("tabsLabel", "Loại báo cáo sản lượng")}
        >
          {tabOrder.map((tabKey) => (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={activeTab === tabKey}
              className={`s90d-tab${activeTab === tabKey ? " s90d-tab--active" : ""}`}
              onClick={() => setActiveTab(tabKey)}
            >
              {tabLabels[tabKey]}
            </button>
          ))}
        </div>

      </div>

      <div
        className="s90d-report-sticky-spacer"
        style={{ height: headerHeight || undefined }}
        aria-hidden="true"
      />

      {chartModalOpen && isSummaryTab ? (
        <Suspense fallback={null}>
          <S90dSummaryChartModal
            isOpen
            onClose={() => setChartModalOpen(false)}
            variant={activeTab === BASE_TABS.DAILY ? "daily" : "total"}
            grandTotalSummary={
              chartSummary?.grandTotalSummary ?? grandTotalSummary
            }
            monthDailySummaries={
              chartSummary?.monthDailySummaries ?? monthDailySummaries
            }
            monthDisplayLabel={monthDisplayLabel}
          />
        </Suspense>
      ) : null}

      {loading ? (
        <div className="s90d-sync-banner" role="status">
          {rt("loadingManual", "Đang tải dữ liệu…")}
        </div>
      ) : null}

      {!hasAnyData ? (
        <div className="s90d-demo-banner dashboard-no-print">
          {rt(
            "manualEntryHint",
            "Chưa có số liệu. Mở tab PRESS, HAIRLINE, ANODIZING hoặc ASSEMBLY để nhập số lượng theo ngày.",
          )}
        </div>
      ) : null}

      {activeTab === BASE_TABS.TOTAL ? (
        <section
          className="s90d-report-section"
          role="tabpanel"
          aria-label={tabLabels[BASE_TABS.TOTAL]}
        >
          <S90dDailyTabPanel variant="total" {...summaryPanelProps} />
        </section>
      ) : activeTab === BASE_TABS.DAILY ? (
        <section
          className="s90d-report-section"
          role="tabpanel"
          aria-label={tabLabels[BASE_TABS.DAILY]}
        >
          <S90dDailyTabPanel {...summaryPanelProps} />
        </section>
      ) : isProcessTab ? (
        <S90dProcessTabPanel
          key={`${activeTab}-${selectedMonthKey}`}
          process={activeTab}
          monthKey={selectedMonthKey}
          monthDayKeys={monthDayKeys}
          processSyncRevision={processSyncRevision}
          getProcessEntry={getProcessEntry}
          onSave={handleProcessSave}
          saving={saving}
          saveProcessDraft={saveProcessDraft}
          loadProcessDraft={loadProcessDraft}
          clearProcessDraft={clearProcessDraft}
          viewGroup={activeSummaryViewGroup}
          onDirtyChange={setProcessDirty}
          saveRef={processSaveRef}
          jumpDateKey={entryJump.dateKey}
          jumpNonce={entryJump.token}
        />
      ) : null}
    </div>
  );
}
