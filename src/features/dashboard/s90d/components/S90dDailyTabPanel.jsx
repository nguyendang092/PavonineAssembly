import React, {
  memo,
  useCallback,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react";
import { FiDownload } from "react-icons/fi";
import { useProductionReportContext } from "../../productionReport/ProductionReportContext";
import { useReportT } from "../../productionReport/useReportTranslation";
import { useProcessLabel } from "../../productionReport/useProcessLabel";
import {
  downloadDataUrl,
  exportNodeToPng,
} from "@/utils/exportDomPng";
import {
  buildMonthDailyRollup,
  mergeMonthDailySummariesForRollup,
} from "../lib/buildS90dDailyRollup";
import {
  formatDateSelectionLabel,
  isFullSelection,
  resolveEffectiveSelection,
} from "../lib/s90dDaySelection";
import { restrictSectionsToDateKeys } from "../../productionReport/productionSummarySections";
import { formatS90dQty, formatS90dUncappedPct, formatShortDateLabel } from "../lib/s90dDisplayUtils";
import { sanitizeDownloadFilenameSegment } from "@/utils/sanitizeDownloadFilenameSegment";
import { toast } from "@/components/ui/toast";
import S90dBoardHeader from "./S90dBoardHeader";
import S90dDayFilterBar from "./S90dDayFilterBar";
import S90dLazyMount from "./S90dLazyMount";
import S90dKpiCards from "./S90dKpiCards";
import S90dStatStrip from "./S90dStatStrip";
import S90dSummaryProcessTable from "./S90dSummaryProcessTable";

function buildBoardExportFilename({
  reportCode,
  isTotalView,
  isAllDaysView,
  isRangeView = false,
  rangeDayCount = 0,
  selectedDateKey,
  monthDisplayLabel,
  productCode,
}) {
  const prefix = sanitizeDownloadFilenameSegment(reportCode) || "S90D";
  const code = sanitizeDownloadFilenameSegment(productCode) || prefix;
  if (isRangeView) {
    return `${prefix}_Tong_${rangeDayCount}_ngay_${code}.png`;
  }
  if (isTotalView) {
    const month = sanitizeDownloadFilenameSegment(monthDisplayLabel) || "Thang";
    return `${prefix}_Tong_${month}_${code}.png`;
  }
  if (isAllDaysView) {
    const month = sanitizeDownloadFilenameSegment(monthDisplayLabel) || "Thang";
    return `${prefix}_Tat_ca_${month}_${code}.png`;
  }
  const date = sanitizeDownloadFilenameSegment(selectedDateKey) || "Ngay";
  return `${prefix}_${date}_${code}.png`;
}

function S90dDailyMonthStats({ rollup, selectedCount = 0, isPartial = false }) {
  const rt = useReportT();
  const processLabelOf = useProcessLabel();

  return (
    <S90dStatStrip
      items={[
        {
          id: "total",
          tone: "total",
          label: isPartial
            ? rt("dailySelectedCumulative", "Lũy kế {{count}} ngày đã chọn", {
                count: selectedCount,
              })
            : rt("dailyMonthCumulative", "Lũy kế tháng"),
          value: formatS90dQty(rollup.monthTotalQty),
          hint: rt("dailyMonthActiveDays", "{{count}} ngày đã nhập", {
            count: rollup.activeDays,
          }),
        },
        {
          id: "ng",
          tone: "ng",
          label: isPartial
            ? rt("dailySelectedNgTotal", "Tổng NG các ngày đã chọn")
            : rt("dailyMonthNgTotal", "Tổng NG lũy kế"),
          value: formatS90dQty(rollup.monthNgQty),
          hint: rt("dailyMonthTopNgLine", "Line NG nhiều nhất: {{process}}", {
            process: processLabelOf(rollup.topNgProcess),
          }),
        },
        {
          id: "rate",
          tone: "rate",
          label: rt("dailyMonthAvgNgRate", "Tỷ lệ NG bình quân"),
          value: formatS90dUncappedPct(rollup.avgNgRate),
          hint: rt("dailyMonthNgTarget", "Mục tiêu < {{target}}%", {
            target: rollup.ngTargetPct.toLocaleString("vi-VN"),
          }),
        },
      ]}
    />
  );
}

function resolveProcessDetails(summary) {
  if (summary?.processDetails?.length) {
    return summary.processDetails;
  }
  return (summary?.processRows ?? []).map((processRow) => ({
    process: processRow.process,
    processRow,
    boardRows: [],
    boardCount: 1,
  }));
}

function skipExportControls(node) {
  if (!(node instanceof Element)) return true;
  return !node.classList.contains("dashboard-no-print");
}

const MAX_BOARDS_PER_IMAGE = 12;
/** Số ngày đầu danh sách dựng ngay (tránh nhấp nháy), phần còn lại dựng khi cuộn tới. */
const EAGER_DAY_COUNT = 3;

function indexByDateKey(dailies = []) {
  return new Map(dailies.map((daily) => [daily.dateKey, daily]));
}

const S90dDailyBoardCard = memo(function S90dDailyBoardCard({
  summary,
  isTotalView = false,
  monthDisplayLabel = "",
  selectedDateKey = "",
  isAllDaysView = false,
  isRangeView = false,
  rangeLabel = "",
  rangeDayCount = 0,
  defaultProductCode,
  targetDayCount = 1,
  rt,
}) {
  const boardExportRef = useRef(null);
  const [exportingImage, setExportingImage] = useState(false);
  const processDetails = useMemo(
    () => resolveProcessDetails(summary),
    [summary],
  );
  const { id: reportId } = useProductionReportContext();
  const showTargetCols = reportId === "s95h" && !isTotalView;
  const dateLabel = isTotalView
    ? monthDisplayLabel
    : isRangeView
      ? rt("dailyRangeShort", "{{count}} ngày", { count: rangeDayCount })
      : formatShortDateLabel(summary?.dateKey, summary?.dateLabel);
  const productCode = summary?.productCode || defaultProductCode;
  const hasData = Boolean(summary?.hasData);

  const handleDownloadBoardImage = useCallback(async () => {
    if (!boardExportRef.current || !hasData || exportingImage) return;

    setExportingImage(true);
    try {
      const dataUrl = await exportNodeToPng(boardExportRef.current, {
        filter: skipExportControls,
      });
      downloadDataUrl(
        dataUrl,
        buildBoardExportFilename({
          reportCode: defaultProductCode,
          isTotalView,
          isAllDaysView,
          isRangeView,
          rangeDayCount,
          selectedDateKey: summary?.dateKey || selectedDateKey,
          monthDisplayLabel,
          productCode,
        }),
      );
    } catch {
      toast.error(
        rt("boardImageExportError", "Không thể tải hình bảng sản lượng."),
      );
    } finally {
      setExportingImage(false);
    }
  }, [
    defaultProductCode,
    exportingImage,
    hasData,
    isAllDaysView,
    isRangeView,
    isTotalView,
    monthDisplayLabel,
    productCode,
    rangeDayCount,
    rt,
    selectedDateKey,
    summary?.dateKey,
  ]);

  if (!summary) return null;

  return (
    <article ref={boardExportRef} className="s90d-board-card">
      <S90dBoardHeader
        title={
          isTotalView
            ? rt("totalBoardTitle", "Bảng tổng hợp tháng")
            : isRangeView
              ? rt("dailyRangeTotalTitle", "Tổng {{count}} ngày đã chọn", {
                  count: rangeDayCount,
                })
              : rt("dailyBoardTitle", "Bảng sản lượng theo ngày")
        }
        meta={[
          {
            label: isTotalView
              ? rt("metaMonthYear", "Tháng/Năm")
              : isRangeView
                ? rt("metaDays", "Các ngày")
                : rt("metaDate", "Ngày"),
            value: isRangeView ? rangeLabel : dateLabel,
          },
          { label: rt("metaProductCode", "Mã hàng"), value: productCode },
        ]}
        actions={
          <button
            type="button"
            className="s90d-image-btn"
            disabled={!hasData || exportingImage}
            onClick={handleDownloadBoardImage}
          >
            <FiDownload className="s90d-btn-icon" aria-hidden="true" />
            <span>
              {exportingImage
                ? rt("boardImageExporting", "Đang tải…")
                : rt("downloadBoardImage", "Tải hình")}
            </span>
          </button>
        }
      />

      {hasData ? (
        <>
          <S90dKpiCards
            totalRow={summary.totalRow}
            processDetails={processDetails}
            showProductYieldBreakdown={false}
          />
          <S90dSummaryProcessTable
            processDetails={processDetails}
            totalRow={summary.totalRow}
            percentRow={summary.percentRow}
            dateLabel={dateLabel}
            productCode={productCode}
            targetDayCount={targetDayCount}
            showTargetCols={showTargetCols}
          />
        </>
      ) : (
        <div className="s90d-daily-empty-day">
          {rt(
            isTotalView ? "totalEmptyHint" : "dailyEmptyDayHint",
            isTotalView
              ? "Chưa có số liệu tháng này. Mở tab công đoạn để nhập."
              : "Chưa có số liệu cho ngày này. Mở tab công đoạn để nhập.",
          )}
        </div>
      )}
    </article>
  );
});

export default memo(function S90dDailyTabPanel({
  monthDailySummaries = [],
  variant = "daily",
  grandTotalSummary = null,
  monthDisplayLabel = "",
  productSections = null,
  monthKey = "",
  selectedDateKeys = null,
  onSelectedDateKeysChange = () => {},
  manualEntryConfig = null,
}) {
  const rt = useReportT();
  const { defaultProductCode } = useProductionReportContext();
  const isTotalView = variant === "total";
  const [exportingAll, setExportingAll] = useState(false);
  // Bật khi cần dựng đủ mọi bảng (chụp ảnh toàn bộ) dù chưa cuộn tới.
  const [forceMountAll, setForceMountAll] = useState(false);
  const allBoardsExportRef = useRef(null);

  const monthSummariesForUi = useMemo(() => {
    if (!productSections?.length) return monthDailySummaries;
    if (productSections.length === 1) {
      return productSections[0].monthDailySummaries;
    }
    return mergeMonthDailySummariesForRollup(
      productSections.map((section) => section.monthDailySummaries),
    );
  }, [monthDailySummaries, productSections]);

  // Tra cứu bảng theo ngày O(1) thay vì .find() trong vòng lặp ngày × mã hàng.
  const dailyByKey = useMemo(
    () => indexByDateKey(monthSummariesForUi),
    [monthSummariesForUi],
  );
  const sectionDailyMaps = useMemo(
    () =>
      (productSections ?? []).map((section) =>
        indexByDateKey(section.monthDailySummaries),
      ),
    [productSections],
  );

  const daysWithData = useMemo(
    () => monthSummariesForUi.filter((daily) => daily.hasData),
    [monthSummariesForUi],
  );
  const validKeys = useMemo(
    () => daysWithData.map((daily) => daily.dateKey),
    [daysWithData],
  );
  const effectiveKeys = useMemo(
    () => resolveEffectiveSelection(selectedDateKeys, validKeys),
    [selectedDateKeys, validKeys],
  );
  const isFull = isFullSelection(effectiveKeys, validKeys);
  // Lịch cập nhật NGAY khi bấm; phần bảng nặng dựng sau (không chặn thao tác).
  const deferredKeys = useDeferredValue(effectiveKeys);
  const isStale = deferredKeys !== effectiveKeys;

  const selectedDailies = useMemo(
    () => effectiveKeys.map((dateKey) => dailyByKey.get(dateKey)).filter(Boolean),
    [dailyByKey, effectiveKeys],
  );

  const rollup = useMemo(
    () =>
      buildMonthDailyRollup(isTotalView ? monthSummariesForUi : selectedDailies),
    [isTotalView, monthSummariesForUi, selectedDailies],
  );

  // Bảng "Tổng N ngày đã chọn": cộng gộp bằng đúng hàm của tab Tổng.
  const rangeTotals = useMemo(() => {
    if (isTotalView || deferredKeys.length < 2) return [];
    const sections = productSections?.length
      ? productSections
      : [
          {
            productCode: defaultProductCode,
            monthDailySummaries,
          },
        ];
    return restrictSectionsToDateKeys(
      sections,
      deferredKeys,
      manualEntryConfig,
    )
      .filter((section) => section.grandTotalSummary?.hasData)
      .map((section) => ({
        productCode: section.productCode,
        summary: section.grandTotalSummary,
        dayCount: Math.max(
          1,
          section.monthDailySummaries.filter((daily) => daily.hasData).length,
        ),
      }));
  }, [
    defaultProductCode,
    deferredKeys,
    isTotalView,
    manualEntryConfig,
    monthDailySummaries,
    productSections,
  ]);

  const handleDownloadAllBoards = useCallback(async () => {
    if (!allBoardsExportRef.current || exportingAll) return;
    setExportingAll(true);
    try {
      // Dựng đủ mọi bảng (một số đang là khung giữ chỗ) rồi mới chụp.
      setForceMountAll(true);
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const dataUrl = await exportNodeToPng(allBoardsExportRef.current, {
        filter: skipExportControls,
      });
      downloadDataUrl(
        dataUrl,
        buildBoardExportFilename({
          reportCode: defaultProductCode,
          isAllDaysView: true,
          monthDisplayLabel,
          productCode: defaultProductCode,
        }),
      );
    } catch {
      toast.error(
        rt("boardImageExportError", "Không thể tải hình bảng sản lượng."),
      );
    } finally {
      setForceMountAll(false);
      setExportingAll(false);
    }
  }, [defaultProductCode, exportingAll, monthDisplayLabel, rt]);

  const renderTotalContent = () => {
    if (productSections?.length) {
      return (
        <div className="s90d-daily-product-stack">
          {productSections.map((section) => (
            <S90dDailyBoardCard
              key={section.productCode}
              summary={section.grandTotalSummary}
              isTotalView
              monthDisplayLabel={monthDisplayLabel}
              defaultProductCode={section.productCode}
              targetDayCount={Math.max(
                1,
                section.monthDailySummaries.filter((daily) => daily.hasData)
                  .length,
              )}
              rt={rt}
            />
          ))}
        </div>
      );
    }
    return (
      <S90dDailyBoardCard
        summary={grandTotalSummary}
        isTotalView
        monthDisplayLabel={monthDisplayLabel}
        defaultProductCode={defaultProductCode}
        targetDayCount={Math.max(1, daysWithData.length)}
        rt={rt}
      />
    );
  };

  // Ảnh gộp nhiều bảng chỉ chụp ổn định tới một giới hạn (ảnh quá dài / quá nhiều
  // phần tử DOM làm trình duyệt treo) → vượt thì khóa nút và gợi ý dùng Excel.
  const exportBoardCount =
    deferredKeys.length * (productSections?.length || 1) + rangeTotals.length;
  const downloadAllDisabledReason =
    exportBoardCount > MAX_BOARDS_PER_IMAGE
      ? rt(
          "boardImageTooMany",
          "Ảnh gộp tối đa {{max}} bảng. Hãy chọn ít ngày hơn hoặc dùng Xuất Excel.",
          { max: MAX_BOARDS_PER_IMAGE },
        )
      : "";

  const renderDailyContent = () => {
    if (!validKeys.length) {
      return (
        <div className="s90d-daily-empty-day">
          {rt(
            "dailyEmptyDayHint",
            "Chưa có số liệu cho ngày này. Mở tab công đoạn để nhập.",
          )}
        </div>
      );
    }
    if (!deferredKeys.length) {
      return (
        <div className="s90d-daily-empty-day">
          {rt(
            "dailyNoneSelectedHint",
            "Chọn ít nhất một ngày để xem bảng sản lượng.",
          )}
        </div>
      );
    }

    const rangeLabel = formatDateSelectionLabel(deferredKeys);
    const sectionCount = productSections?.length || 1;

    return (
      <div
        ref={allBoardsExportRef}
        className={`s90d-daily-all-days-stack${isStale ? " is-stale" : ""}`}
        aria-busy={isStale}
      >
        {rangeTotals.map(({ productCode, summary, dayCount }) => (
          <S90dDailyBoardCard
            key={`range-${productCode}`}
            summary={summary}
            isRangeView
            rangeLabel={rangeLabel}
            rangeDayCount={deferredKeys.length}
            targetDayCount={dayCount}
            monthDisplayLabel={monthDisplayLabel}
            defaultProductCode={productCode}
            rt={rt}
          />
        ))}

        {deferredKeys.map((dateKey, index) => (
          <S90dLazyMount
            key={dateKey}
            eager={index < EAGER_DAY_COUNT}
            forceMount={forceMountAll}
            minHeight={520 * sectionCount}
            className={
              productSections?.length ? "s90d-daily-day-product-group" : ""
            }
          >
            {productSections?.length ? (
              productSections.map((section, sectionIndex) => (
                <S90dDailyBoardCard
                  key={`${dateKey}-${section.productCode}`}
                  summary={sectionDailyMaps[sectionIndex]?.get(dateKey)}
                  selectedDateKey={dateKey}
                  monthDisplayLabel={monthDisplayLabel}
                  defaultProductCode={section.productCode}
                  rt={rt}
                />
              ))
            ) : (
              <S90dDailyBoardCard
                summary={dailyByKey.get(dateKey)}
                selectedDateKey={dateKey}
                monthDisplayLabel={monthDisplayLabel}
                defaultProductCode={defaultProductCode}
                rt={rt}
              />
            )}
          </S90dLazyMount>
        ))}
      </div>
    );
  };

  return (
    <div className="s90d-daily-dashboard">
      {!isTotalView ? (
        <S90dDayFilterBar
          monthKey={monthKey}
          monthDisplayLabel={monthDisplayLabel}
          monthDailySummaries={monthSummariesForUi}
          selectedKeys={effectiveKeys}
          validKeys={validKeys}
          onChange={onSelectedDateKeysChange}
          monthAvgNgRate={rollup.avgNgRate}
          onDownloadAll={handleDownloadAllBoards}
          exportingAll={exportingAll}
          downloadAllDisabledReason={downloadAllDisabledReason}
        />
      ) : null}

      <S90dDailyMonthStats
        rollup={rollup}
        selectedCount={effectiveKeys.length}
        isPartial={!isTotalView && !isFull && validKeys.length > 0}
      />

      {isTotalView ? renderTotalContent() : renderDailyContent()}
    </div>
  );
});
