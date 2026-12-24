// Biểu đồ trang chủ — tách riêng để recharts không nằm trong chunk HomeDashboardPage.
import { memo, useId } from "react";
import { format, parseISO } from "date-fns";
import {
  Area,
  AreaChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { HOME_DASHBOARD_PRODUCTS } from "./useHomeDashboardData";

/** Đỉnh trục Y: chừa ~12% phía trên cho số trên điểm, làm tròn lên mốc đẹp (…, 20.000, 25.000, 30.000). */
function chartAxisTop(dataMax) {
  const target = (Number(dataMax) || 0) * 1.12;
  if (target <= 0) return 4;
  const step = 10 ** Math.floor(Math.log10(target)) / 2;
  return Math.ceil(target / step) * step;
}

export const Sparkline = memo(function Sparkline({ data, dataKey, color }) {
  const gid = useId().replace(/:/g, "");
  return (
    <div className="hd-kpi__spark" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 4, right: 2, bottom: 2, left: 2 }}
        >
          <defs>
            <linearGradient id={`spark-${gid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2}
            fill={`url(#spark-${gid})`}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
});

function TrendTooltip({ active, payload, label, fmt, dateFmt }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="hd-tooltip">
      <p className="hd-tooltip__title">{dateFmt(label)}</p>
      {payload.map((item) => (
        <p key={item.dataKey} className="hd-tooltip__row">
          <span
            className="hd-dot"
            style={{ background: item.color }}
            aria-hidden
          />
          <span className="hd-tooltip__name">{item.name}</span>
          <span className="tabular-nums">{fmt(item.value)}</span>
        </p>
      ))}
    </div>
  );
}

/** Số trên điểm biểu đồ: chữ sáng có viền nền để đọc được khi đè lên vùng tô. */
function PointValueLabel({ x, y, value, show, fmt }) {
  if (!show || !value || x == null || y == null) return null;
  return (
    <text x={x} y={y - 9} textAnchor="middle" className="hd-point-label">
      {fmt(value)}
    </text>
  );
}

export const TrendChart = memo(function TrendChart({
  trendData,
  dotted,
  labeledPoints,
  fmtInt,
  shortDate,
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={trendData}
        margin={{ top: 16, right: 8, bottom: 0, left: 0 }}
      >
        <defs>
          {HOME_DASHBOARD_PRODUCTS.map((p) => (
            <linearGradient
              key={p.id}
              id={`hd-area-${p.id}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={p.color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={p.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid
          vertical={false}
          stroke="rgba(148,163,184,0.14)"
          strokeDasharray="3 4"
        />
        <XAxis
          dataKey="dateKey"
          tickFormatter={shortDate}
          tick={{ fill: "#8fa3c4", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          minTickGap={16}
          padding={{ left: 28, right: 28 }}
        />
        <YAxis
          tickFormatter={fmtInt}
          tick={{ fill: "#8fa3c4", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          width={56}
          allowDecimals={false}
          domain={[0, chartAxisTop]}
        />
        <Tooltip
          cursor={{ stroke: "rgba(148,163,184,0.35)" }}
          content={
            <TrendTooltip
              fmt={fmtInt}
              dateFmt={(key) => format(parseISO(key), "dd/MM/yyyy")}
            />
          }
        />
        {HOME_DASHBOARD_PRODUCTS.map((p) => (
          <Area
            key={p.id}
            type="monotone"
            dataKey={p.id}
            name={p.code}
            stroke={p.color}
            strokeWidth={2}
            fill={`url(#hd-area-${p.id})`}
            dot={dotted ? { r: 3, strokeWidth: 0, fill: p.color } : false}
            activeDot={{
              r: 5,
              stroke: "#0f1d3a",
              strokeWidth: 2,
            }}
            isAnimationActive={false}
          >
            <LabelList
              dataKey={p.id}
              content={(props) => (
                <PointValueLabel
                  {...props}
                  show={labeledPoints[p.id]?.has(props.index)}
                  fmt={fmtInt}
                />
              )}
            />
          </Area>
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
});
