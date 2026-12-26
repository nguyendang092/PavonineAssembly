/**
 * Tuần báo cáo cho màn Báo cáo cải tiến — cùng cách đếm với `getCurrentWeek`:
 * `ceil((số ngày đã qua, có phần lẻ giờ + thứ của 1/1 + 1) / 7)`. Vì có phần lẻ giờ nên ngày
 * thứ d của năm (0 = 1/1) thuộc tuần `floor((d + thứ1/1 + 1) / 7) + 1` — tuần chạy từ thứ Bảy
 * đến thứ Sáu, tuần 1 bắt đầu từ 1/1.
 */
import {
  calculatePercentage,
  calculateTotal,
  getCurrentWeek,
} from "./performanceChartData";

const DAY_MS = 86400000;

function daysInYear(year) {
  return (new Date(year + 1, 0, 1) - new Date(year, 0, 1)) / DAY_MS;
}

/** Tuần của ngày thứ `dayIndex` (0 = 1/1) — giống `getCurrentWeek`. */
export function weekOfDayIndex(year, dayIndex) {
  const jan1Day = new Date(year, 0, 1).getDay();
  return Math.floor((dayIndex + jan1Day + 1) / 7) + 1;
}

/** Số tuần có ngày thuộc năm `year` (dữ liệu có tối đa 53 ô tuần). */
export function weeksInYear(year) {
  return Math.min(53, weekOfDayIndex(year, daysInYear(year) - 1));
}

/** Ngày đầu / cuối của tuần `week` trong năm `year` (đã cắt theo năm). */
export function weekDateRange(year, week) {
  const jan1Day = new Date(year, 0, 1).getDay();
  const startIdx = Math.max(0, 7 * week - 8 - jan1Day);
  const endIdx = Math.min(daysInYear(year) - 1, 7 * week - 2 - jan1Day);
  return {
    start: new Date(year, 0, 1 + startIdx),
    end: new Date(year, 0, 1 + endIdx),
  };
}

/** Tuần mặc định để báo cáo: tuần vừa xong (giống bảng cũ). */
export function defaultReportWeek(year) {
  return Math.max(1, getCurrentWeek(year) - 1);
}

/** Tuần lớn nhất được chọn: năm nay → tuần hiện tại; năm khác → hết năm. */
export function maxReportWeek(year, now = new Date()) {
  if (year === now.getFullYear()) {
    return Math.min(getCurrentWeek(year), weeksInYear(year));
  }
  if (year > now.getFullYear()) return 1;
  return weeksInYear(year);
}

export function clampWeek(week, year) {
  return Math.min(
    Math.max(1, Math.round(Number(week) || 1)),
    maxReportWeek(year),
  );
}

/** Tổng đề xuất của mọi team trong từng tuần 1..`upToWeek`. */
export function weeklyTotals(rows, upToWeek) {
  const out = [];
  for (let week = 1; week <= upToWeek; week += 1) {
    let total = 0;
    for (const row of rows ?? []) total += Number(row.weeks?.[`W${week}`]) || 0;
    out.push({ week, total });
  }
  return out;
}

/** Một dòng team tại tuần `week`: số tuần đó, lũy kế W1..week, % đạt mục tiêu. */
export function teamWeekSummary(row, week) {
  const weekValue = Number(row.weeks?.[`W${week}`]) || 0;
  const total = calculateTotal(row, week + 1);
  const target = Number(row.target) || 0;
  return {
    team: row.team,
    weekValue,
    total,
    target,
    pct: Number(calculatePercentage(total, target)),
  };
}

/**
 * Số ô khác nhau giữa bản đã lưu và bản đang sửa (mục tiêu + từng tuần), cộng số team
 * thêm / bớt. 0 = không có gì để lưu.
 */
export function countChanges(savedRows, rows) {
  const saved = new Map((savedRows ?? []).map((r) => [r.team, r]));
  const current = new Set();
  let n = 0;
  for (const row of rows ?? []) {
    current.add(row.team);
    const before = saved.get(row.team);
    if (!before) {
      n += 1;
      continue;
    }
    if ((Number(before.target) || 0) !== (Number(row.target) || 0)) n += 1;
    const keys = new Set([
      ...Object.keys(before.weeks ?? {}),
      ...Object.keys(row.weeks ?? {}),
    ]);
    for (const key of keys) {
      if (
        (Number(before.weeks?.[key]) || 0) !== (Number(row.weeks?.[key]) || 0)
      )
        n += 1;
    }
  }
  for (const team of saved.keys()) if (!current.has(team)) n += 1;
  return n;
}
