import React, { memo } from "react";
import {
  Bar,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_DRAG_MIME } from "@/utils/chartOrderStorage";
import {
  resolveWorkplaceAreaStatus,
  resolveWorkplaceAreaTheme,
} from "../lib/workplaceAreaTheme";

const AXIS_FONT = '"JetBrains Mono", ui-monospace, monospace';
const LABEL_FONT = '"Inter", "Segoe UI", ui-sans-serif, system-ui, sans-serif';

const formatCount = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString() : "";
};

/** Nhãn số trên đầu cột — viền trắng để không bị đường NG che. */
function BarValueLabel({ x, y, width, value }) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return (
    <text
      x={x + width / 2}
      y={y - 4}
      textAnchor="middle"
      fontSize={12}
      fontWeight={600}
      fontFamily={LABEL_FONT}
      fill="#111827"
      stroke="#ffffff"
      strokeWidth={4}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {n.toLocaleString()}
    </text>
  );
}

const TOOLTIP_CONTENT_STYLE = {
  backgroundColor: "rgba(15, 23, 42, 0.92)",
  border: "none",
  borderRadius: 8,
  padding: 10,
  fontSize: 11,
};
const TOOLTIP_LABEL_STYLE = { color: "#fff", fontWeight: 600 };
const TOOLTIP_ITEM_STYLE = { color: "#fff" };
const LEGEND_WRAPPER_STYLE = {
  fontSize: 10,
  fontWeight: 500,
  fontFamily: LABEL_FONT,
  color: "#64748b",
  paddingTop: 6,
};

function WorkplaceAreaChartCard({
  area,
  combo,
  workplaceDragOverArea,
  setWorkplaceDragOverArea,
  handleWorkplaceAreaReorder,
  chartDragHandleTitle,
  areaLabel,
  areaMetrics,
  statusStableLabel,
  statusWatchLabel,
  statusWarningLabel,
  footerGoodLabel,
  footerNgLabel,
  footerPeakLabel,
  panelDesc,
}) {
  const theme = resolveWorkplaceAreaTheme(area);
  const status = resolveWorkplaceAreaStatus(areaMetrics?.ngRate);
  const statusLabel =
    status === "stable"
      ? statusStableLabel
      : status === "watch"
        ? statusWatchLabel
        : status === "warning"
          ? statusWarningLabel
          : null;

  return (
    <article
      className={`wpd-chart-card${
        workplaceDragOverArea === area ? " wpd-chart-card--drag-over" : ""
      }`}
      style={{ "--wpd-area-accent": theme.accent }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setWorkplaceDragOverArea(area);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setWorkplaceDragOverArea((d) => (d === area ? null : d));
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        const from = e.dataTransfer.getData(CHART_DRAG_MIME);
        setWorkplaceDragOverArea(null);
        if (from) handleWorkplaceAreaReorder(from, area);
      }}
    >
      <header
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(CHART_DRAG_MIME, area);
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={() => setWorkplaceDragOverArea(null)}
        className="wpd-chart-card__header"
        title={chartDragHandleTitle}
      >
        <div className="wpd-chart-card__title-wrap">
          <h3 className="wpd-chart-card__title">
            <span className="wpd-chart-card__drag" aria-hidden>
              ⋮⋮
            </span>
            <span className="wpd-chart-card__title-dot" aria-hidden />
            <span className="wpd-chart-card__title-main truncate">{areaLabel}</span>
            <span className="wpd-chart-card__title-sep" aria-hidden>
              ·
            </span>
            <span className="wpd-chart-card__title-sub">{panelDesc}</span>
          </h3>
        </div>
        {statusLabel ? (
          <span className={`wpd-status-badge wpd-status-badge--${status}`}>
            {statusLabel}
          </span>
        ) : null}
      </header>

      <div className="wpd-chart-card__canvas">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={combo.rows}
            margin={{ top: 42, right: 4, bottom: 8, left: 2 }}
          >
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={8}
              tick={{
                fontSize: 11,
                fontWeight: 700,
                fontFamily: AXIS_FONT,
                fill: "#0f172a",
              }}
              tickMargin={14}
            />
            <YAxis
              yAxisId="good"
              axisLine={false}
              tickLine={false}
              tickCount={5}
              domain={[0, (max) => Math.ceil(max * 1.12)]}
              tickFormatter={formatCount}
              tick={{
                fontSize: 9,
                fontWeight: 500,
                fontFamily: AXIS_FONT,
                fill: "#64748b",
              }}
              width={44}
            />
            <YAxis
              yAxisId="ng"
              orientation="right"
              hide
              domain={[0, (max) => Math.ceil(max * 1.12)]}
            />
            <Tooltip
              formatter={(value, name) => [formatCount(value), name]}
              contentStyle={TOOLTIP_CONTENT_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
              itemStyle={TOOLTIP_ITEM_STYLE}
              cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
            />
            <Legend
              verticalAlign="bottom"
              align="center"
              iconType="square"
              iconSize={8}
              wrapperStyle={LEGEND_WRAPPER_STYLE}
            />
            <Bar
              yAxisId="good"
              dataKey="good"
              name={combo.barLabel}
              fill={combo.barColor}
              radius={[4, 4, 4, 4]}
              maxBarSize={28}
              animationDuration={420}
            >
              <LabelList dataKey="good" content={<BarValueLabel />} />
            </Bar>
            <Line
              yAxisId="ng"
              type="monotone"
              dataKey="ng"
              name={combo.lineLabel}
              stroke={combo.lineColor}
              strokeWidth={2.5}
              dot={{ r: 4, fill: combo.lineColor, stroke: "#fff", strokeWidth: 2 }}
              activeDot={{ r: 6 }}
              animationDuration={420}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <footer className="wpd-chart-card__footer">
        <div className="wpd-chart-foot">
          <p className="wpd-chart-foot__label">{footerGoodLabel}</p>
          <p className="wpd-chart-foot__value">
            {(areaMetrics?.totalGood ?? 0).toLocaleString("vi-VN")}
          </p>
        </div>
        <div className="wpd-chart-foot">
          <p className="wpd-chart-foot__label">{footerNgLabel}</p>
          <p className="wpd-chart-foot__value">
            {(areaMetrics?.totalNG ?? 0).toLocaleString("vi-VN")}
          </p>
        </div>
        <div className="wpd-chart-foot">
          <p className="wpd-chart-foot__label">{footerPeakLabel}</p>
          <p className="wpd-chart-foot__value">
            {areaMetrics?.peakDay
              ? `${areaMetrics.peakDay} · ${(areaMetrics.peakGood ?? 0).toLocaleString("vi-VN")}`
              : "—"}
          </p>
        </div>
      </footer>
    </article>
  );
}

export default memo(WorkplaceAreaChartCard);
