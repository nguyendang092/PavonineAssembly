import {
  calculatePercentage,
  calculateTotal,
} from "@/features/performance/performanceChartData";

/**
 * Command board palette — 60-30-10. Giá trị là biến CSS (định nghĩa trong
 * performanceChart.css) để bảng tự theo theme sáng / tối của app.
 */
export const PERF_THEME = {
  bg: "var(--perf-bg)",
  panel: "var(--perf-panel)",
  panelHeader: "var(--perf-panel-2)",
  border: "var(--perf-border)",
  text: "var(--perf-text)",
  textMuted: "var(--perf-muted)",
  accent: "var(--perf-accent)",
  good: "var(--perf-good)",
  goodDim: "var(--perf-good-dim)",
  warn: "var(--perf-warn)",
  warnDim: "var(--perf-warn-dim)",
  bad: "var(--perf-bad)",
  badDim: "var(--perf-bad-dim)",
};

/** Màu thật (hex/rgb) của một biến PERF_THEME — cho chỗ không hiểu var(), như xuất PNG. */
export function resolvePerfColor(value, el = document.documentElement) {
  const m = /^var\((--[\w-]+)\)$/.exec(String(value || ""));
  if (!m || typeof window === "undefined") return value;
  return getComputedStyle(el).getPropertyValue(m[1]).trim() || value;
}

export function resolveAchievementStatus(pct) {
  const value = Number(pct);
  if (!Number.isFinite(value)) {
    return {
      level: "bad",
      labelKey: "performanceChart.statusBad",
      labelDefault: "Nguy cấp",
      color: PERF_THEME.bad,
      bg: PERF_THEME.badDim,
    };
  }
  if (value >= 100) {
    return {
      level: "good",
      labelKey: "performanceChart.statusGood",
      labelDefault: "Đạt tốt",
      color: PERF_THEME.good,
      bg: PERF_THEME.goodDim,
    };
  }
  if (value >= 75) {
    return {
      level: "warn",
      labelKey: "performanceChart.statusWarn",
      labelDefault: "Cần đẩy mạnh",
      color: PERF_THEME.warn,
      bg: PERF_THEME.warnDim,
    };
  }
  return {
    level: "bad",
    labelKey: "performanceChart.statusBad",
    labelDefault: "Nguy cấp",
    color: PERF_THEME.bad,
    bg: PERF_THEME.badDim,
  };
}

export function buildPerformanceKpiSummary(data, currentWeekNumber) {
  const prevWeek = Math.max(1, currentWeekNumber - 1);
  let pctSum = 0;
  let pctCount = 0;
  let goodTeams = 0;
  let cumulativeTotal = 0;
  let cumulativeTarget = 0;
  let weekTotal = 0;

  for (const row of data) {
    const total = calculateTotal(row, currentWeekNumber);
    const pct = Number(calculatePercentage(total, row.target));
    const weekVal = row.weeks[`W${prevWeek}`] || 0;

    cumulativeTotal += total;
    cumulativeTarget += Number(row.target) || 0;
    weekTotal += weekVal;

    if (Number.isFinite(pct)) {
      pctSum += pct;
      pctCount += 1;
      if (pct >= 100) goodTeams += 1;
    }
  }

  const avgPct = pctCount > 0 ? pctSum / pctCount : 0;

  return {
    prevWeek,
    avgPct,
    goodTeams,
    teamCount: data.length,
    cumulativeTotal,
    cumulativeTarget,
    weekTotal,
    avgStatus: resolveAchievementStatus(avgPct),
  };
}

/**
 * Màu nhận diện team (theo thứ tự team trong năm, không theo xếp hạng). Tránh xanh lá / cam / đỏ
 * vì ba màu đó dành cho tình trạng. Team thứ 7 trở đi dùng chung màu xám "khác".
 */
const TEAM_COLOR_COUNT = 6;

export function teamColor(index) {
  return index >= 0 && index < TEAM_COLOR_COUNT
    ? `var(--perf-team-${index + 1})`
    : "var(--perf-team-other)";
}
