import { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  LuCalendarCheck,
  LuGauge,
  LuTarget,
  LuTrendingDown,
  LuTrendingUp,
  LuTrophy,
} from "react-icons/lu";
import Badge from "@/components/ui/Badge";
import { cardClass, cx } from "@/components/ui/uiClasses";
import {
  buildPerformanceKpiSummary,
  resolveAchievementStatus,
} from "./performanceChartTheme";

const LEVEL_TONE = { good: "success", warn: "warning", bad: "danger" };

/** Mỗi ô một sắc nhận diện: dải màu mép trên + ô icon nhuộm nhạt. */
const TILE_TONE = {
  brand: {
    bar: "border-t-brand-600 dark:border-t-brand-500",
    chip: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200",
  },
  violet: {
    bar: "border-t-violet-500",
    chip: "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  },
  sky: {
    bar: "border-t-sky-500",
    chip: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  },
  emerald: {
    bar: "border-t-emerald-500",
    chip: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
};

function Tile({ tone, icon: Icon, label, value, children }) {
  const c = TILE_TONE[tone];
  return (
    <article
      className={cx(cardClass, "border-t-[3px] px-4 pb-3.5 pt-3", c.bar)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <p className="mt-1 text-[1.65rem] font-bold leading-tight tabular-nums text-slate-900 dark:text-slate-50">
            {value}
          </p>
        </div>
        <span
          className={cx(
            "grid h-10 w-10 shrink-0 place-items-center rounded-lg",
            c.chip,
          )}
          aria-hidden
        >
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <div className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
        {children}
      </div>
    </article>
  );
}

function MeterBar({ pct }) {
  const { color, bg } = resolveAchievementStatus(pct);
  return (
    <div
      className="mb-1.5 h-1.5 overflow-hidden rounded-full"
      style={{ background: bg }}
      aria-hidden
    >
      <div
        className="h-full rounded-full"
        style={{
          width: `${Math.min(100, Math.max(0, pct))}%`,
          background: color,
        }}
      />
    </div>
  );
}

/**
 * Bốn số tổng của tuần đang chọn. Cách tính giữ nguyên `buildPerformanceKpiSummary`
 * (trước đây cố định tuần vừa xong; giờ theo tuần báo cáo đang chọn).
 */
function PerformanceKpiStrip({
  rows,
  summaries,
  weekly,
  week,
  formatNumber,
  formatPct,
}) {
  const { t } = useTranslation();
  const s = useMemo(
    () => buildPerformanceKpiSummary(rows, week + 1),
    [rows, week],
  );
  const prev = week > 1 ? (weekly[week - 2]?.total ?? 0) : null;
  const delta = prev == null ? null : s.weekTotal - prev;
  const overallPct = s.cumulativeTarget
    ? (s.cumulativeTotal / s.cumulativeTarget) * 100
    : 0;
  const gap = s.cumulativeTarget - s.cumulativeTotal;
  const split = useMemo(() => {
    const out = { good: 0, warn: 0, bad: 0 };
    for (const x of summaries) out[resolveAchievementStatus(x.pct).level] += 1;
    return out;
  }, [summaries]);
  const avgLevel = resolveAchievementStatus(s.avgPct);
  const DeltaIcon = delta > 0 ? LuTrendingUp : LuTrendingDown;

  return (
    <section
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      aria-label={t("performanceChart.kpiSection")}
    >
      <Tile
        tone="brand"
        icon={LuCalendarCheck}
        label={t("performanceChart.kpiWeekOutput", { week })}
        value={formatNumber(s.weekTotal)}
      >
        {delta == null ? (
          t("performanceChart.kpiWeekHintFirst")
        ) : (
          <span
            className={cx(
              "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium tabular-nums",
              delta > 0 &&
                "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
              delta < 0 &&
                "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300",
              delta === 0 &&
                "bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300",
            )}
          >
            {delta !== 0 ? (
              <DeltaIcon className="h-3.5 w-3.5" aria-hidden />
            ) : null}
            {t("performanceChart.kpiWeekHint", {
              delta: `${delta > 0 ? "+" : ""}${formatNumber(delta)}`,
              prev: week - 1,
            })}
          </span>
        )}
      </Tile>

      <Tile
        tone="violet"
        icon={LuTarget}
        label={t("performanceChart.kpiCumulative")}
        value={
          <>
            {formatNumber(s.cumulativeTotal)}
            <span className="text-base font-semibold text-slate-400 dark:text-slate-500">
              {" "}
              / {formatNumber(s.cumulativeTarget)}
            </span>
          </>
        }
      >
        <MeterBar pct={overallPct} />
        <span className="tabular-nums">
          {t("performanceChart.kpiCumulativeHint", {
            pct: formatPct(overallPct),
          })}
          {" · "}
          {gap > 0
            ? t("performanceChart.kpiRemaining", { n: formatNumber(gap) })
            : t("performanceChart.kpiExceeded", { n: formatNumber(-gap) })}
        </span>
      </Tile>

      <Tile
        tone="sky"
        icon={LuGauge}
        label={t("performanceChart.kpiAvgAchievement")}
        value={formatPct(s.avgPct)}
      >
        <MeterBar pct={s.avgPct} />
        <span className="flex flex-wrap items-center gap-2">
          <Badge tone={LEVEL_TONE[avgLevel.level]}>
            {t(avgLevel.labelKey, avgLevel.labelDefault)}
          </Badge>
          {t("performanceChart.kpiAvgHint", { count: s.teamCount })}
        </span>
      </Tile>

      <Tile
        tone="emerald"
        icon={LuTrophy}
        label={t("performanceChart.kpiGoodTeams")}
        value={
          <>
            {s.goodTeams}
            <span className="text-base font-semibold text-slate-400 dark:text-slate-500">
              {" "}
              / {s.teamCount}
            </span>
          </>
        }
      >
        <div
          className="mb-1.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full"
          role="img"
          aria-label={t("performanceChart.kpiStatusSplit")}
        >
          {["good", "warn", "bad"].map((lvl) =>
            split[lvl] ? (
              <span
                key={lvl}
                className="h-full"
                style={{
                  flexGrow: split[lvl],
                  background: `var(--perf-${lvl})`,
                }}
              />
            ) : null,
          )}
        </div>
        <span className="flex flex-wrap gap-x-3 gap-y-0.5">
          {[
            ["good", "statusGood"],
            ["warn", "statusWarn"],
            ["bad", "statusBad"],
          ].map(([lvl, key]) => (
            <span key={lvl} className="inline-flex items-center gap-1">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: `var(--perf-${lvl})` }}
                aria-hidden
              />
              <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                {split[lvl]}
              </span>
              {t(`performanceChart.${key}`)}
            </span>
          ))}
        </span>
      </Tile>
    </section>
  );
}

export default memo(PerformanceKpiStrip);
