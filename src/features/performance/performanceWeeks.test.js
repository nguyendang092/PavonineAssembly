import { afterEach, describe, expect, it, vi } from "vitest";
import { getCurrentWeek } from "./performanceChartData";
import {
  countChanges,
  defaultReportWeek,
  maxReportWeek,
  teamWeekSummary,
  weekDateRange,
  weekOfDayIndex,
  weeklyTotals,
  weeksInYear,
} from "./performanceWeeks";

afterEach(() => vi.useRealTimers());

describe("week maths matches getCurrentWeek", () => {
  it.each([2024, 2025, 2026, 2027])(
    "every day of %i falls in its week range",
    (year) => {
      const days = (new Date(year + 1, 0, 1) - new Date(year, 0, 1)) / 86400000;
      for (let d = 0; d < days; d += 1) {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(year, 0, 1 + d, 10, 30));
        const week = getCurrentWeek(year);
        expect(weekOfDayIndex(year, d)).toBe(week);
        const { start, end } = weekDateRange(year, week);
        const day = new Date(year, 0, 1 + d);
        expect(day >= start && day <= end).toBe(true);
      }
    },
  );

  it("weeks run Saturday to Friday after week 1", () => {
    const { start, end } = weekDateRange(2026, 51);
    expect(start.getDay()).toBe(6);
    expect(end.getDay()).toBe(5);
    expect(weeksInYear(2026)).toBeLessThanOrEqual(53);
  });
});

describe("report week bounds", () => {
  it("defaults to the week just finished and caps at the current week", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 25, 9));
    expect(defaultReportWeek(2026)).toBe(getCurrentWeek(2026) - 1);
    expect(maxReportWeek(2026)).toBe(getCurrentWeek(2026));
    expect(maxReportWeek(2027)).toBe(1);
    expect(maxReportWeek(2025)).toBe(weeksInYear(2025));
  });
});

describe("summaries", () => {
  const rows = [
    { team: "PRESS", target: 10, weeks: { W1: 2, W2: 3, W3: 4 } },
    { team: "MC", target: 0, weeks: { W2: 5 } },
  ];

  it("sums all teams per week", () => {
    expect(weeklyTotals(rows, 3).map((w) => w.total)).toEqual([2, 8, 4]);
  });

  it("cumulates up to and including the report week", () => {
    expect(teamWeekSummary(rows[0], 2)).toMatchObject({
      weekValue: 3,
      total: 5,
      target: 10,
      pct: 50,
    });
    expect(teamWeekSummary(rows[1], 2).pct).toBe(0);
  });

  it("counts edited cells and team changes", () => {
    const edited = [
      { team: "PRESS", target: 12, weeks: { W1: 2, W2: 3, W3: 9 } },
      { team: "NEW", target: 0, weeks: {} },
    ];
    expect(countChanges(rows, rows)).toBe(0);
    // target + W3 + team mới + team MC bị xoá
    expect(countChanges(rows, edited)).toBe(4);
  });
});
