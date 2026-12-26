import { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { LuChartBar, LuChartColumnStacked } from "react-icons/lu";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { cx } from "@/components/ui/uiClasses";
import {
  PERF_THEME,
  resolveAchievementStatus,
  teamColor,
} from "./performanceChartTheme";

const AXIS_TICK = { fill: PERF_THEME.textMuted, fontSize: 12 };

/** Tiêu đề thẻ biểu đồ: ô icon nhuộm nhạt theo sắc của thẻ. */
function ChartTitle({ icon: Icon, tone, children }) {
  return (
    <span className="flex items-center gap-2.5">
      <span
        className={cx(
          "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
          tone === "violet"
            ? "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
            : "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200",
        )}
        aria-hidden
      >
        <Icon className="h-4 w-4" />
      </span>
      {children}
    </span>
  );
}

function LegendDot({ color, children }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="h-2.5 w-2.5 shrink-0 rounded-sm"
        style={{ background: color }}
        aria-hidden
      />
      {children}
    </span>
  );
}

function TooltipBox({ title, lines }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <p className="mb-1 font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </p>
      {lines.map((line, i) =>
        typeof line === "string" ? (
          <p
            key={line}
            className="tabular-nums text-slate-600 dark:text-slate-300"
          >
            {line}
          </p>
        ) : (
          <div key={i}>{line}</div>
        ),
      )}
    </div>
  );
}

/**
 * Tiến độ theo team: một thang duy nhất là % lũy kế / mục tiêu (các team có mục tiêu rất khác
 * nhau nên so bằng %), vạch đứt ở 100%. Số tuyệt đối nằm trong chú thích khi rê chuột.
 */
export const PerformanceProgressChart = memo(function PerformanceProgressChart({
  cardRef,
  chartRef,
  summaries,
  formatNumber,
  formatPct,
  onDownloadPng,
  onDownloadSvg,
}) {
  const { t } = useTranslation();
  const maxPct = Math.max(100, ...summaries.map((s) => s.pct || 0));
  const domainMax = Math.ceil((maxPct + 10) / 20) * 20;
  const height = Math.max(180, summaries.length * 44 + 48);

  return (
    <div ref={cardRef}>
      <Card
        title={
          <ChartTitle icon={LuChartBar} tone="brand">
            {t("performanceChart.chartProgressTitle")}
          </ChartTitle>
        }
        description={t("performanceChart.chartProgressHint")}
        actions={
          <span className="flex gap-2" data-no-export="true">
            <Button size="sm" onClick={onDownloadPng}>
              {t("performanceChart.exportPng")}
            </Button>
            <Button size="sm" onClick={onDownloadSvg}>
              {t("performanceChart.exportSvg")}
            </Button>
          </span>
        }
      >
        <div ref={chartRef} style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={summaries}
              layout="vertical"
              margin={{ top: 4, right: 56, bottom: 4, left: 4 }}
              barCategoryGap={10}
            >
              <CartesianGrid horizontal={false} stroke={PERF_THEME.border} />
              <XAxis
                type="number"
                domain={[0, domainMax]}
                tickFormatter={(v) => `${v}%`}
                tick={AXIS_TICK}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="team"
                width={112}
                tick={{ ...AXIS_TICK, fill: PERF_THEME.text, fontWeight: 600 }}
                tickFormatter={(v) =>
                  String(v).length > 12 ? `${String(v).slice(0, 12)}…` : v
                }
                axisLine={false}
                tickLine={false}
              />
              <ReferenceLine
                x={100}
                stroke={PERF_THEME.textMuted}
                strokeDasharray="4 4"
              />
              <Tooltip
                cursor={{ fill: "var(--table-row-hover)" }}
                content={({ active, payload }) => {
                  const s = active ? payload?.[0]?.payload : null;
                  if (!s) return null;
                  return (
                    <TooltipBox
                      title={s.team}
                      lines={[
                        formatPct(s.pct),
                        t("performanceChart.chartTooltipProgress", {
                          total: formatNumber(s.total),
                          target: formatNumber(s.target),
                        }),
                      ]}
                    />
                  );
                }}
              />
              <Bar dataKey="pct" radius={[0, 4, 4, 0]} maxBarSize={22}>
                {summaries.map((s) => (
                  <Cell
                    key={s.team}
                    fill={resolveAchievementStatus(s.pct).color}
                  />
                ))}
                <LabelList
                  dataKey="pct"
                  position="right"
                  formatter={(v) => formatPct(v)}
                  style={{
                    fill: PERF_THEME.text,
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
          <LegendDot color={PERF_THEME.good}>
            {t("performanceChart.chartLegendGood")}
          </LegendDot>
          <LegendDot color={PERF_THEME.warn}>
            {t("performanceChart.chartLegendWarn")}
          </LegendDot>
          <LegendDot color={PERF_THEME.bad}>
            {t("performanceChart.chartLegendBad")}
          </LegendDot>
        </p>
      </Card>
    </div>
  );
});

/**
 * Số đề xuất theo tuần, xếp chồng theo team (màu nhận diện team, giống chấm màu trong bảng).
 * Tuần đang chọn đậm màu, các tuần khác nhạt đi; bấm cột để đổi tuần.
 */
export const PerformanceTrendChart = memo(function PerformanceTrendChart({
  rows,
  maxWeek,
  week,
  formatNumber,
  onSelectWeek,
}) {
  const { t } = useTranslation();
  const data = useMemo(() => {
    const out = [];
    for (let w = 1; w <= maxWeek; w += 1) {
      const point = { week: w, total: 0 };
      rows.forEach((row, i) => {
        const v = Number(row.weeks?.[`W${w}`]) || 0;
        point[`t${i}`] = v;
        point.total += v;
      });
      out.push(point);
    }
    return out;
  }, [rows, maxWeek]);
  const last = rows.length - 1;

  return (
    <Card
      title={
        <ChartTitle icon={LuChartColumnStacked} tone="violet">
          {t("performanceChart.chartTrendTitle")}
        </ChartTitle>
      }
      description={t("performanceChart.chartTrendHint")}
    >
      <div style={{ height: 268 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 4, bottom: 0, left: -12 }}
            barCategoryGap={2}
            onClick={(state) => {
              const picked = state?.activePayload?.[0]?.payload?.week;
              if (picked) onSelectWeek(picked);
            }}
          >
            <CartesianGrid vertical={false} stroke={PERF_THEME.border} />
            <XAxis
              dataKey="week"
              tickFormatter={(v) => `W${v}`}
              tick={AXIS_TICK}
              axisLine={false}
              tickLine={false}
              minTickGap={12}
            />
            <YAxis
              allowDecimals={false}
              tick={AXIS_TICK}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            <ReferenceLine
              x={week}
              stroke={PERF_THEME.accent}
              strokeDasharray="3 3"
              ifOverflow="extendDomain"
            />
            <Tooltip
              cursor={{ fill: "var(--table-row-hover)" }}
              content={({ active, payload }) => {
                const w = active ? payload?.[0]?.payload : null;
                if (!w) return null;
                return (
                  <TooltipBox
                    title={t("performanceChart.colWeek", { week: w.week })}
                    lines={[
                      t("performanceChart.chartTooltipTotal", {
                        count: formatNumber(w.total),
                      }),
                      ...rows
                        .map((row, i) => ({ row, i, v: w[`t${i}`] }))
                        .filter((x) => x.v > 0)
                        .map(({ row, i, v }) => (
                          <span
                            key={row.team || i}
                            className="flex items-center justify-between gap-4 tabular-nums text-slate-600 dark:text-slate-300"
                          >
                            <LegendDot color={teamColor(i)}>
                              {row.team}
                            </LegendDot>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {formatNumber(v)}
                            </span>
                          </span>
                        )),
                    ]}
                  />
                );
              }}
            />
            {rows.map((row, i) => (
              <Bar
                key={row.team || i}
                dataKey={`t${i}`}
                name={row.team}
                stackId="teams"
                fill={teamColor(i)}
                radius={i === last ? [3, 3, 0, 0] : 0}
                className="cursor-pointer"
                isAnimationActive={false}
              >
                {data.map((d) => (
                  <Cell key={d.week} fillOpacity={d.week === week ? 1 : 0.42} />
                ))}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
        {rows.map((row, i) => (
          <LegendDot key={row.team || i} color={teamColor(i)}>
            {row.team}
          </LegendDot>
        ))}
      </p>
    </Card>
  );
});
