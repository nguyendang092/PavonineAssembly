import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import {
  LuChevronLeft,
  LuChevronRight,
  LuCircleCheck,
  LuClipboardList,
  LuPencil,
  LuCheck,
  LuRefreshCw,
  LuSave,
  LuUndo2,
} from "react-icons/lu";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import IconButton from "@/components/ui/IconButton";
import LoadingBlock from "@/components/ui/LoadingBlock";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import PageHeader from "@/components/ui/PageHeader";
import { toast } from "@/components/ui/toast";
import { confirmDialog } from "@/components/ui/confirmDialog";
import { fieldClass } from "@/components/ui/uiClasses";
import { db, ref, set } from "@/services/firebase";
import { useUserIdentity, useUserPermissions } from "@/contexts/UserContext";
import { isAdminAccess } from "@/config/authRoles";
import { usePerformanceYearData } from "./usePerformanceYearData";
import {
  canAddTeamName,
  createTeamTemplate,
  deriveRowsForYear,
  isRemovableTeam,
} from "./performanceChartData";
import {
  clampWeek,
  countChanges,
  defaultReportWeek,
  maxReportWeek,
  teamWeekSummary,
  weekDateRange,
  weeklyTotals,
} from "./performanceWeeks";
import { PERF_THEME, resolvePerfColor } from "./performanceChartTheme";
import PerformanceKpiStrip from "./PerformanceKpiStrip";
import PerformanceWeekTable from "./PerformanceWeekTable";
import {
  PerformanceProgressChart,
  PerformanceTrendChart,
} from "./PerformanceCharts";
import "./performanceChart.css";

function RefreshSpinner() {
  return <LoadingSpinner size="xs" className="text-current" aria-label="" />;
}

const FIRST_YEAR = 2021;

function ymdStamp() {
  return format(new Date(), "yyyyMMdd");
}

function downloadHref(href, name) {
  const a = document.createElement("a");
  a.download = name;
  a.href = href;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Báo cáo cải tiến: số đề xuất cải tiến từng team theo tuần, so với mục tiêu năm.
 * Dữ liệu `performanceData/{năm}` = [{ team, target, weeks: { W1..W53 } }] (không đổi).
 */
export default function PerformanceChart() {
  const { t, i18n } = useTranslation();
  const { user } = useUserIdentity();
  const { userRole } = useUserPermissions();
  const canEdit = isAdminAccess(user, userRole);

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [week, setWeek] = useState(() => defaultReportWeek(currentYear));
  const [editTargets, setEditTargets] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");

  const {
    yearDataStore,
    setYearDataStore,
    data,
    setData,
    loading,
    isRefreshing,
    refresh,
  } = usePerformanceYearData(selectedYear);

  const chartRef = useRef(null);
  const cardRef = useRef(null);

  const locale = i18n.language?.startsWith("ko") ? "ko-KR" : "vi-VN";
  const numberFmt = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const pctFmt = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [locale],
  );
  const formatNumber = useCallback(
    (n) => numberFmt.format(n || 0),
    [numberFmt],
  );
  const formatPct = useCallback(
    (n) => `${pctFmt.format(Number(n) || 0)}%`,
    [pctFmt],
  );

  const years = useMemo(() => {
    const list = [];
    for (let y = currentYear + 1; y >= FIRST_YEAR; y -= 1) list.push(y);
    return list;
  }, [currentYear]);

  const maxWeek = maxReportWeek(selectedYear);
  const weekOptions = useMemo(
    () =>
      Array.from({ length: maxWeek }, (_, i) => {
        const w = i + 1;
        const { start, end } = weekDateRange(selectedYear, w);
        return {
          week: w,
          label: t("performanceChart.weekOption", {
            week: w,
            from: format(start, "dd/MM"),
            to: format(end, "dd/MM"),
          }),
        };
      }),
    [maxWeek, selectedYear, t],
  );
  const weekRange = weekDateRange(selectedYear, week);
  const weekRangeText = `${format(weekRange.start, "dd/MM")} – ${format(
    weekRange.end,
    "dd/MM/yyyy",
  )}`;

  const savedRows = useMemo(
    () => deriveRowsForYear(selectedYear, yearDataStore[selectedYear]),
    [selectedYear, yearDataStore],
  );
  const changeCount = useMemo(
    () => countChanges(savedRows, data),
    [savedRows, data],
  );
  const dirty = changeCount > 0;

  const summaries = useMemo(
    () => data.map((row) => teamWeekSummary(row, week)),
    [data, week],
  );
  const totals = useMemo(() => {
    const sum = { weekValue: 0, total: 0, target: 0 };
    for (const s of summaries) {
      sum.weekValue += s.weekValue;
      sum.total += s.total;
      sum.target += s.target;
    }
    return { ...sum, pct: sum.target ? (sum.total / sum.target) * 100 : 0 };
  }, [summaries]);
  const weekly = useMemo(() => weeklyTotals(data, maxWeek), [data, maxWeek]);

  // Rời trang khi còn thay đổi chưa lưu → trình duyệt hỏi lại.
  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const changeYear = useCallback(
    async (nextYear) => {
      if (nextYear === selectedYear) return;
      if (
        dirty &&
        !(await confirmDialog({
          message: t("performanceChart.unsavedYearConfirm", {
            count: changeCount,
          }),
          tone: "danger",
        }))
      )
        return;
      setSelectedYear(nextYear);
      setWeek(defaultReportWeek(nextYear));
      setEditTargets(false);
      setNewTeamName("");
    },
    [changeCount, dirty, selectedYear, t],
  );

  const selectWeek = useCallback(
    (w) => setWeek(clampWeek(w, selectedYear)),
    [selectedYear],
  );

  const handleChange = useCallback(
    (index, field, value) => {
      if (!canEdit) return;
      const num = Math.max(0, Number(value) || 0);
      setData((prev) => {
        const updated = [...prev];
        const row = updated[index];
        updated[index] =
          field === "target"
            ? { ...row, target: num }
            : { ...row, weeks: { ...row.weeks, [field]: num } };
        return updated;
      });
    },
    [canEdit, setData],
  );

  const handleAddTeam = useCallback(() => {
    if (!canEdit) return;
    const check = canAddTeamName(selectedYear, newTeamName, data);
    if (!check.ok) {
      const key = {
        empty: "performanceChart.teamEmpty",
        base: "performanceChart.teamBase",
        duplicate: "performanceChart.teamDuplicate",
      }[check.reason];
      if (key) toast.warning(t(key));
      return;
    }
    setData((prev) => [...prev, createTeamTemplate(check.name)]);
    setNewTeamName("");
  }, [canEdit, selectedYear, newTeamName, data, setData, t]);

  const handleRemoveTeam = useCallback(
    async (index) => {
      if (!canEdit) return;
      const row = data[index];
      if (!row || !isRemovableTeam(selectedYear, row.team)) return;
      if (
        !(await confirmDialog({
          message: t("performanceChart.removeTeamConfirm", { team: row.team }),
          tone: "danger",
        }))
      )
        return;
      setData((prev) => prev.filter((_, i) => i !== index));
    },
    [canEdit, data, selectedYear, setData, t],
  );

  const handleDiscard = useCallback(async () => {
    if (
      !(await confirmDialog({
        message: t("performanceChart.discardConfirm", { count: changeCount }),
        tone: "danger",
      }))
    )
      return;
    setData(savedRows);
  }, [changeCount, savedRows, setData, t]);

  const handleSave = useCallback(async () => {
    if (!canEdit) {
      toast.warning(t("performanceChart.saveAdminOnly"));
      return;
    }
    setSaving(true);
    try {
      await set(ref(db, `performanceData/${selectedYear}`), data);
      setYearDataStore((prev) => ({ ...prev, [selectedYear]: data }));
      setEditTargets(false);
      toast.success(t("performanceChart.saved"));
    } catch (error) {
      console.error("Error saving to Firebase:", error);
      toast.error(t("performanceChart.saveFailed"));
    } finally {
      setSaving(false);
    }
  }, [canEdit, selectedYear, data, setYearDataStore, t]);

  const downloadChartAsSVG = useCallback(() => {
    const svg = chartRef.current?.querySelector("svg");
    if (!svg) return;
    let svgString = new XMLSerializer().serializeToString(svg);
    if (!svgString.startsWith("<?xml")) {
      svgString = `<?xml version="1.0" encoding="UTF-8"?>\n${svgString}`;
    }
    const url = URL.createObjectURL(
      new Blob([svgString], { type: "image/svg+xml;charset=utf-8" }),
    );
    downloadHref(url, `performance-chart-${ymdStamp()}.svg`);
    URL.revokeObjectURL(url);
  }, []);

  const downloadChartAsPNG = useCallback(() => {
    const node = cardRef.current;
    if (!node) return;
    void import("html-to-image")
      .then(({ toPng }) =>
        toPng(node, {
          backgroundColor: resolvePerfColor(PERF_THEME.panel, node),
          pixelRatio: Math.max(2, window.devicePixelRatio || 1),
          cacheBust: true,
          filter: (n) => !(n.dataset && n.dataset.noExport === "true"),
        }),
      )
      .then((dataUrl) =>
        downloadHref(dataUrl, `performance-chart-${ymdStamp()}.png`),
      )
      .catch((err) => {
        console.error("Export PNG failed:", err);
      });
  }, []);

  if (loading && data.length === 0) {
    return (
      <div className="perf-page">
        <LoadingBlock className="min-h-[40vh]" />
      </div>
    );
  }

  return (
    <div className="perf-page">
      <PageHeader
        title={t("performanceChart.pageTitle")}
        subtitle={t("performanceChart.pageSubtitle")}
        actions={
          <>
            <select
              value={selectedYear}
              onChange={(e) => changeYear(Number(e.target.value))}
              aria-label={t("performanceChart.yearLabel")}
              className={fieldClass({
                inline: true,
                className: "w-44 pr-8",
              })}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y === currentYear
                    ? t("performanceChart.yearCurrent", { year: y })
                    : y}
                </option>
              ))}
            </select>
            <IconButton
              icon={isRefreshing ? RefreshSpinner : LuRefreshCw}
              size="lg"
              label={
                isRefreshing
                  ? t("performanceChart.refreshing")
                  : t("performanceChart.refresh")
              }
              onClick={refresh}
              disabled={isRefreshing}
              className="sm:order-last"
            />
            <div
              className="flex items-center gap-1"
              role="group"
              aria-label={t("performanceChart.weekLabel")}
            >
              <IconButton
                icon={LuChevronLeft}
                size="lg"
                label={t("performanceChart.prevWeek")}
                onClick={() => selectWeek(week - 1)}
                disabled={week <= 1}
              />
              <select
                value={week}
                onChange={(e) => selectWeek(Number(e.target.value))}
                aria-label={t("performanceChart.weekLabel")}
                className={fieldClass({
                  inline: true,
                  className: "w-56 pr-8 font-semibold",
                })}
              >
                {weekOptions.map((o) => (
                  <option key={o.week} value={o.week}>
                    {o.label}
                  </option>
                ))}
              </select>
              <IconButton
                icon={LuChevronRight}
                size="lg"
                label={t("performanceChart.nextWeek")}
                onClick={() => selectWeek(week + 1)}
                disabled={week >= maxWeek}
              />
            </div>
          </>
        }
      />

      <section
        className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 dark:border-brand-500/30 dark:bg-brand-500/10"
        aria-live="polite"
      >
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-600 text-white dark:bg-brand-500"
          aria-hidden
        >
          <LuClipboardList className="h-5 w-5" />
        </span>
        <div className="min-w-[12rem] flex-1">
          <p className="text-sm font-semibold text-brand-800 dark:text-brand-100">
            {t("performanceChart.reportHeading", { week, year: selectedYear })}
            <span className="block font-normal sm:ml-2 sm:inline text-brand-700/80 dark:text-brand-200/80">
              {weekRangeText}
            </span>
          </p>
          <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-300">
            {t("performanceChart.reportSummary", {
              week: formatNumber(totals.weekValue),
              pct: formatPct(totals.pct),
              good: summaries.filter((x) => x.pct >= 100).length,
              count: summaries.length,
            })}
          </p>
        </div>
        {canEdit ? (
          dirty ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              <span
                className="h-1.5 w-1.5 rounded-full bg-amber-500"
                aria-hidden
              />
              {t("performanceChart.reportUnsaved", { count: changeCount })}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
              <LuCircleCheck className="h-3.5 w-3.5" aria-hidden />
              {t("performanceChart.reportSaved")}
            </span>
          )
        ) : null}
      </section>

      <PerformanceKpiStrip
        rows={data}
        summaries={summaries}
        weekly={weekly}
        week={week}
        formatNumber={formatNumber}
        formatPct={formatPct}
      />

      <Card
        padding={false}
        className="mt-4 overflow-hidden"
        title={t(
          canEdit
            ? "performanceChart.tableTitle"
            : "performanceChart.tableTitleViewer",
          { week },
        )}
        description={
          canEdit
            ? t("performanceChart.tableHint", { range: weekRangeText })
            : t("performanceChart.tableHintViewer", { range: weekRangeText })
        }
        actions={
          canEdit ? (
            <>
              <Button
                variant="ghost"
                icon={editTargets ? LuCheck : LuPencil}
                onClick={() => setEditTargets((v) => !v)}
              >
                {editTargets
                  ? t("performanceChart.editTargetsDone")
                  : t("performanceChart.editTargets")}
              </Button>
              {dirty ? (
                <Button
                  icon={LuUndo2}
                  onClick={handleDiscard}
                  disabled={saving}
                >
                  {t("performanceChart.discard")}
                </Button>
              ) : null}
              <Button
                variant="primary"
                icon={LuSave}
                loading={saving}
                disabled={!dirty}
                onClick={handleSave}
              >
                {saving
                  ? t("performanceChart.saving")
                  : dirty
                    ? t("performanceChart.saveWithCount", {
                        count: changeCount,
                      })
                    : t("performanceChart.saveButton")}
              </Button>
            </>
          ) : null
        }
      >
        <div className="mt-4">
          <PerformanceWeekTable
            rows={data}
            summaries={summaries}
            totals={totals}
            week={week}
            year={selectedYear}
            canEdit={canEdit}
            editTargets={canEdit && editTargets}
            formatNumber={formatNumber}
            formatPct={formatPct}
            onChangeCell={handleChange}
            newTeamName={newTeamName}
            onNewTeamNameChange={setNewTeamName}
            onAddTeam={handleAddTeam}
            onRemoveTeam={handleRemoveTeam}
          />
        </div>
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <PerformanceProgressChart
          cardRef={cardRef}
          chartRef={chartRef}
          summaries={summaries}
          formatNumber={formatNumber}
          formatPct={formatPct}
          onDownloadPng={downloadChartAsPNG}
          onDownloadSvg={downloadChartAsSVG}
        />
        <PerformanceTrendChart
          rows={data}
          maxWeek={maxWeek}
          week={week}
          formatNumber={formatNumber}
          onSelectWeek={selectWeek}
        />
      </div>
    </div>
  );
}
