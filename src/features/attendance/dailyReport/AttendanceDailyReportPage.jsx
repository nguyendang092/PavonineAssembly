import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  LuCalendarDays,
  LuChevronLeft,
  LuChevronRight,
  LuFileSpreadsheet,
  LuImage,
  LuRefreshCw,
} from "react-icons/lu";
import AttendanceDailyReportTable from "./AttendanceDailyReportTable";
import AttendanceDailyReportMetrics from "./AttendanceDailyReportMetrics";
import AttendanceDailyReportOverview from "./AttendanceDailyReportOverview";
import PayrollMonthGridLoadingOverlay from "@/features/payroll/timesheet/PayrollMonthGridLoadingOverlay";
import {
  buildAttendanceDailyReportFromRaw,
  buildAttendanceDailyReportGrid,
  buildDailyReportDashboardMetrics,
  buildDailyReportProcessOverview,
  formatDailyReportAbsentRate,
} from "./attendanceDailyReportStats";
import {
  getDateKeyByAddDays,
  getDateKeyBySubtractDays,
  getTodayDateKeyLocal,
} from "@/utils/dateKey";
import {
  exportAttendanceDailyReportExcel,
  exportAttendanceDailyReportImage,
} from "./attendanceDailyReportExport";
import { useAttendanceDailyReportData } from "./useAttendanceDailyReportData";
import { ISO_DATE_KEY_RE } from "@/utils/dateKey";
import { useSelectedDateWithTodayRollover } from "@/hooks/useSelectedDateWithTodayRollover";
import { toast } from "@/components/ui/toast";
import { useToastWhen } from "@/hooks/useToastWhen";
import "./attendanceDailyReport.css";
import "../hrPageCompact.css";
import { buttonClass, iconButtonClass } from "@/components/ui/uiClasses";

const EMPTY_REPORT = buildAttendanceDailyReportGrid([], []);

function AttendanceDailyReportPage() {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const exportRef = useRef(null);
  const [exportingImage, setExportingImage] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const dateFromUrl = searchParams.get("date");
  const urlDateKey =
    dateFromUrl && ISO_DATE_KEY_RE.test(dateFromUrl) ? dateFromUrl : null;
  const { selectedDate, setSelectedDate } =
    useSelectedDateWithTodayRollover(urlDateKey);

  useEffect(() => {
    if (selectedDate === dateFromUrl) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("date", selectedDate);
        return next;
      },
      { replace: true },
    );
  }, [selectedDate, dateFromUrl, setSearchParams]);

  const displayLocale = useMemo(() => {
    const lang = (i18n.language || "vi").toLowerCase();
    return lang.startsWith("ko") ? "ko-KR" : "vi-VN";
  }, [i18n.language]);

  const tl = useCallback(
    (key, defaultValue, options) =>
      t(`attendanceList.${key}`, defaultValue, options),
    [t],
  );

  const {
    loading,
    switching,
    ready,
    isRevalidating,
    refresh,
    error,
    regularRaw,
    seasonalRaw,
    dayMeta,
  } = useAttendanceDailyReportData(selectedDate);

  useToastWhen(
    error
      ? tl("dailyReportError", "Không tải được dữ liệu: {{error}}", { error })
      : "",
  );

  // Chỉ tính khi đủ cả 2 nguồn của đúng ngày (1 lần / ngày, có cache theo snapshot).
  // Lúc đổi ngày giữ báo cáo trước đó (làm mờ) thay vì nháy trắng.
  const lastReportRef = useRef(EMPTY_REPORT);
  const report = useMemo(() => {
    if (error) return EMPTY_REPORT;
    if (!ready) return lastReportRef.current;
    return buildAttendanceDailyReportFromRaw(regularRaw, seasonalRaw, {
      locale: displayLocale,
    });
  }, [error, ready, regularRaw, seasonalRaw, displayLocale]);
  useEffect(() => {
    lastReportRef.current = report;
  }, [report]);

  const metrics = useMemo(
    () => buildDailyReportDashboardMetrics(report.rows, report.summary),
    [report],
  );

  const overview = useMemo(
    () => buildDailyReportProcessOverview(report.rows),
    [report],
  );

  const todayKey = getTodayDateKeyLocal();
  const isToday = selectedDate === todayKey;

  const formattedDateChip = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    if (!y || !m || !d) return selectedDate;
    return new Date(y, m - 1, d).toLocaleDateString(displayLocale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, [selectedDate, displayLocale]);

  const labels = useMemo(
    () => ({
      process: tl("dailyReportProcess", "Công đoạn"),
      category: tl("dailyReportCategory", "Phân loại"),
      dayShift: tl("dailyReportDayShift", "Ca ngày"),
      nightShift: tl("dailyReportNightShift", "Ca đêm"),
      headcount: tl("dailyReportHeadcount", "Tổng NS"),
      absence: tl("dailyReportAbsence", "Vắng / phép"),
      present: tl("dailyReportPresent", "Hiện diện"),
      absenceRate: tl("dailyReportAbsenceRate", "Tỷ lệ vắng"),
      remarks: tl("dailyReportRemarks", "Ghi chú"),
      pendingShort: tl("dailyReportPendingShort", "Chưa đ.danh"),
      regularWorker: tl("dailyReportRegularWorker", "Chính thức"),
      dailyWorker: tl("dailyReportDailyWorker", "Thời vụ"),
      total: tl("dailyReportTotal", "TỔNG"),
      grandTotal: tl("dailyReportGrandTotal", "TỔNG CỘNG"),
      metricsAria: tl("dailyReportMetricsAria", "Tóm tắt điểm danh"),
      metricsTotalHeadcount: tl("dailyReportMetricsTotalHeadcount", "Tổng nhân sự"),
      metricsPresent: tl("dailyReportMetricsPresent", "Hiện diện thực tế"),
      metricsAbsenceRate: tl("dailyReportMetricsAbsenceRate", "Tỷ lệ vắng tổng"),
      metricsAttention: tl("dailyReportMetricsAttention", "Công đoạn cần chú ý"),
      metricsAttentionNone: tl(
        "dailyReportMetricsAttentionNone",
        "Không có công đoạn vượt ngưỡng",
      ),
      metricsHeadcountDetail: (regular, seasonal) =>
        tl(
          "dailyReportMetricsHeadcountDetail",
          "{{regular}} chính thức · {{seasonal}} thời vụ",
          { regular, seasonal },
        ),
      metricsPresentDetail: (day, night) =>
        tl(
          "dailyReportMetricsPresentDetail",
          "Ca ngày {{day}} · Ca đêm {{night}}",
          { day, night },
        ),
      metricsAbsenceDetail: (absent, pending) =>
        tl(
          "dailyReportMetricsAbsenceDetail",
          "{{absent}} vắng / phép · {{pending}} chưa điểm danh",
          { absent, pending },
        ),
      dateLabel: tl("dailyReportDateLabel", "Ngày"),
      metricsPending: tl("dailyReportMetricsPending", "Chưa điểm danh"),
      metricsPendingDetail: tl(
        "dailyReportMetricsPendingDetail",
        "Chưa có giờ vào hoặc loại phép",
      ),
      tierLabel: (tier) =>
        tier === "bad"
          ? tl("dailyReportTierBad", "Vượt ngưỡng")
          : tier === "warn"
            ? tl("dailyReportTierWarn", "Cần theo dõi")
            : tl("dailyReportTierOk", "Ổn định"),
      overviewTitle: tl("dailyReportOverviewTitle", "Tình hình theo công đoạn"),
      overviewSubtitle: tl(
        "dailyReportOverviewSubtitle",
        "Tổng nhân sự cả ca ngày và ca đêm, chính thức và thời vụ",
      ),
      overviewNoStaff: tl("dailyReportOverviewNoStaff", "Không có nhân sự"),
      legendAria: tl("dailyReportLegendAria", "Chú thích biểu đồ"),
      legendPresent: tl("dailyReportPresent", "Hiện diện"),
      legendAbsent: tl("dailyReportAbsence", "Vắng / phép"),
      legendPending: tl("dailyReportMetricsPending", "Chưa điểm danh"),
      overviewRowAria: (row) =>
        tl(
          "dailyReportOverviewRowAria",
          "{{process}}: {{total}} nhân sự, {{present}} hiện diện, {{absent}} vắng / phép, {{pending}} chưa điểm danh, tỷ lệ vắng {{rate}}",
          {
            process: row.labelKo,
            total: row.total,
            present: row.present,
            absent: row.absent,
            pending: row.pending,
            rate: formatDailyReportAbsentRate(row.absentRate),
          },
        ),
    }),
    [tl],
  );

  const exportTitle = tl(
    "dailyReportDashboardTitle",
    "Điểm danh nhân sự SẢN XUẤT",
  );

  const handleExportImage = useCallback(async () => {
    if (exportingImage || loading || switching || error || !exportRef.current) return;
    setExportingImage(true);
    try {
      await exportAttendanceDailyReportImage({
        node: exportRef.current,
        dateKey: selectedDate,
      });
    } catch {
      toast.error(
        tl(
          "dailyReportImageExportError",
          "Không thể tải hình báo cáo. Vui lòng thử lại.",
        ),
      );
    } finally {
      setExportingImage(false);
    }
  }, [error, exportingImage, loading, switching, selectedDate, tl]);

  const handleExportExcel = useCallback(async () => {
    if (exportingExcel || loading || switching || error) return;
    setExportingExcel(true);
    try {
      await exportAttendanceDailyReportExcel({
        dateKey: selectedDate,
        rows: report.rows,
        summary: report.summary,
        metrics,
        labels,
        title: exportTitle,
      });
    } catch {
      toast.error(
        tl(
          "dailyReportExcelExportError",
          "Không thể xuất Excel. Vui lòng thử lại.",
        ),
      );
    } finally {
      setExportingExcel(false);
    }
  }, [
    error,
    exportTitle,
    exportingExcel,
    labels,
    loading,
    switching,
    metrics,
    report,
    selectedDate,
    tl,
  ]);

  const goToDate = useCallback(
    (v) => {
      if (!ISO_DATE_KEY_RE.test(v)) return;
      setSelectedDate(v);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("date", v);
        return next;
      });
    },
    [setSearchParams, setSelectedDate],
  );

  const handleDateChange = (e) => goToDate(e.target.value);

  const dayBadge = dayMeta.isHolidayDay
    ? tl("holidayDayBadge", "Ngày lễ")
    : dayMeta.isCompensatoryDay
      ? tl("compensatoryDayBadge", "Nghỉ bù")
      : dayMeta.isOffDay
        ? tl("offDayBadge", "Ngày nghỉ")
        : "";

  const busy = loading || switching;
  const hasReport = !loading && !error;

  return (
    <div className="attendance-daily-report hr-page-compact max-w-[1600px] mx-auto px-2 py-2 md:px-4 md:py-3">
      <div className="adr-sheet">
        <div className="adr-toolbar adr-no-export">
          <div className="adr-datenav" role="group" aria-label={labels.dateLabel}>
            <button
              type="button"
              className={iconButtonClass({ size: "lg" })}
              onClick={() => goToDate(getDateKeyBySubtractDays(selectedDate, 1))}
              aria-label={tl("dailyReportPrevDay", "Ngày trước")}
              title={tl("dailyReportPrevDay", "Ngày trước")}
            >
              <LuChevronLeft aria-hidden />
            </button>
            <label className="adr-date-chip">
              <LuCalendarDays aria-hidden className="adr-date-chip__icon" />
              <input
                type="date"
                className="adr-date-chip__input"
                value={selectedDate}
                max={todayKey}
                onChange={handleDateChange}
                aria-label={labels.dateLabel}
              />
            </label>
            <button
              type="button"
              className={iconButtonClass({ size: "lg" })}
              onClick={() => goToDate(getDateKeyByAddDays(selectedDate, 1))}
              disabled={selectedDate >= todayKey}
              aria-label={tl("dailyReportNextDay", "Ngày sau")}
              title={tl("dailyReportNextDay", "Ngày sau")}
            >
              <LuChevronRight aria-hidden />
            </button>
            <button
              type="button"
              className={buttonClass({ variant: "ghost", size: "sm" })}
              onClick={() => goToDate(todayKey)}
              disabled={isToday}
            >
              {tl("dailyReportToday", "Hôm nay")}
            </button>
          </div>
          <div className="adr-head__actions">
            <button
              type="button"
              className={buttonClass({ size: "sm" })}
              onClick={refresh}
              disabled={busy}
              aria-busy={isRevalidating}
            >
              <LuRefreshCw
                aria-hidden
                className={isRevalidating ? "adr-spin" : undefined}
              />
              {isRevalidating
                ? tl("dailyReportRefreshing", "Đang làm mới…")
                : tl("dailyReportRefresh", "Làm mới")}
            </button>
            <button
              type="button"
              className={buttonClass({ size: "sm" })}
              onClick={() => void handleExportImage()}
              disabled={busy || !!error || exportingImage}
              aria-busy={exportingImage}
            >
              <LuImage aria-hidden />
              {exportingImage
                ? tl("dailyReportImageExporting", "Đang tải…")
                : tl("dailyReportDownloadImage", "Tải hình")}
            </button>
            <button
              type="button"
              className={buttonClass({ variant: "primary", size: "sm" })}
              onClick={() => void handleExportExcel()}
              disabled={busy || !!error || exportingExcel}
              aria-busy={exportingExcel}
            >
              <LuFileSpreadsheet aria-hidden />
              {exportingExcel
                ? tl("dailyReportExcelExporting", "Đang xuất…")
                : tl("dailyReportExportExcel", "Xuất Excel")}
            </button>
          </div>
        </div>

        <div
          ref={exportRef}
          className={`adr-export-root${switching ? " adr-export-root--stale" : ""}`}
          aria-busy={busy}
        >
          <header className="adr-head">
            <div className="adr-head__title-block">
              <p className="adr-head__eyebrow">
                {tl("dailyReportDashboardSubtitle", "Thống kê điểm danh mỗi ngày ở Sản xuất")}
              </p>
              <h1 className="adr-head__title">{exportTitle}</h1>
            </div>
            <div className="adr-head__date">
              <span className="adr-head__date-text">{formattedDateChip}</span>
              {isToday ? (
                <span className="adr-day-badge adr-day-badge--today">
                  {tl("dailyReportToday", "Hôm nay")}
                </span>
              ) : null}
              {dayBadge ? <span className="adr-day-badge">{dayBadge}</span> : null}
            </div>
          </header>

          {hasReport ? (
            <>
              <AttendanceDailyReportMetrics metrics={metrics} labels={labels} />
              <AttendanceDailyReportOverview overview={overview} labels={labels} />
            </>
          ) : null}

          <div className="adr-table-panel">
            <PayrollMonthGridLoadingOverlay
              active={busy}
              mode="overlay"
              message={tl("dailyReportLoading", "Đang tải báo cáo…")}
            />
            {loading ? (
              <div className="adr-table-skeleton" aria-hidden />
            ) : (
              <AttendanceDailyReportTable
                rows={report.rows}
                summary={report.summary}
                dateKey={selectedDate}
                locale={displayLocale}
                labels={labels}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(AttendanceDailyReportPage);
