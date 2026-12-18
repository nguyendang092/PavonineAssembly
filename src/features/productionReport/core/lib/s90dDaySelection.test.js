import { describe, expect, it } from "vitest";
import {
  addDateRange,
  buildDaysFileSuffix,
  buildMonthCalendarWeeks,
  formatDateSelectionLabel,
  groupConsecutiveDateKeys,
  isFullSelection,
  normalizeDateSelection,
  findNextValidDateKey,
  pickLastNDateKeys,
  removeDateRange,
  resolveEffectiveSelection,
  shiftDateKey,
  selectDateRange,
  toggleDateKey,
} from "./s90dDaySelection";

const VALID = [
  "2026-12-01",
  "2026-12-02",
  "2026-12-03",
  "2026-12-05",
  "2026-12-08",
];

describe("chọn nhiều ngày", () => {
  it("null = tất cả ngày có số liệu; mảng được lọc + sắp xếp + bỏ trùng", () => {
    expect(resolveEffectiveSelection(null, VALID)).toEqual(VALID);
    expect(
      resolveEffectiveSelection(
        ["2026-12-05", "2026-12-01", "2026-12-05", "2026-12-04"],
        VALID,
      ),
    ).toEqual(["2026-12-01", "2026-12-05"]);
    expect(resolveEffectiveSelection([], VALID)).toEqual([]);
  });

  it("isFullSelection", () => {
    expect(isFullSelection(VALID, VALID)).toBe(true);
    expect(isFullSelection(VALID.slice(0, 2), VALID)).toBe(false);
    expect(isFullSelection([], [])).toBe(false);
  });

  it("toggle bật/tắt từng ngày, giữ thứ tự", () => {
    let s = toggleDateKey([], "2026-12-03", VALID);
    s = toggleDateKey(s, "2026-12-01", VALID);
    expect(s).toEqual(["2026-12-01", "2026-12-03"]);
    s = toggleDateKey(s, "2026-12-03", VALID);
    expect(s).toEqual(["2026-12-01"]);
    // ngày không có số liệu bị bỏ qua
    expect(toggleDateKey(s, "2026-12-04", VALID)).toEqual(["2026-12-01"]);
  });

  it("chọn khoảng chỉ lấy ngày có số liệu, bất kể chiều chọn", () => {
    expect(selectDateRange("2026-12-02", "2026-12-08", VALID)).toEqual([
      "2026-12-02",
      "2026-12-03",
      "2026-12-05",
      "2026-12-08",
    ]);
    expect(selectDateRange("2026-12-08", "2026-12-05", VALID)).toEqual([
      "2026-12-05",
      "2026-12-08",
    ]);
  });

  it("Shift+click cộng thêm khoảng vào lựa chọn hiện có", () => {
    expect(
      addDateRange(["2026-12-08"], "2026-12-01", "2026-12-03", VALID),
    ).toEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-08"]);
  });

  it("N ngày gần nhất", () => {
    expect(pickLastNDateKeys(VALID, 3)).toEqual([
      "2026-12-03",
      "2026-12-05",
      "2026-12-08",
    ]);
    expect(pickLastNDateKeys(VALID.slice(0, 2), 7)).toEqual(
      VALID.slice(0, 2),
    );
  });

  it("normalize bỏ khóa lạ", () => {
    expect(normalizeDateSelection(["x", "2026-12-01"], VALID)).toEqual([
      "2026-12-01",
    ]);
  });
});

describe("lịch tháng (Thứ Hai đầu tuần)", () => {
  it("tháng 12/2026 bắt đầu Thứ Ba → 1 ô trống đầu, 31 ngày, đủ tuần", () => {
    const weeks = buildMonthCalendarWeeks("2026-12");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0][0]).toBeNull();
    expect(weeks[0][1]).toEqual({ day: 1, dateKey: "2026-12-01" });
    const days = weeks.flat().filter(Boolean);
    expect(days).toHaveLength(31);
    expect(days[30].dateKey).toBe("2026-12-31");
  });

  it("tháng 2/2026: 28 ngày, bắt đầu Chủ Nhật → 6 ô trống đầu", () => {
    const weeks = buildMonthCalendarWeeks("2026-02");
    expect(weeks[0].filter((c) => c === null)).toHaveLength(6);
    expect(weeks.flat().filter(Boolean)).toHaveLength(28);
  });

  it("monthKey sai → rỗng", () => {
    expect(buildMonthCalendarWeeks("abc")).toEqual([]);
  });
});

describe("nhãn & tên file", () => {
  it("gom ngày liên tiếp", () => {
    expect(groupConsecutiveDateKeys(VALID)).toEqual([
      { from: "2026-12-01", to: "2026-12-03", count: 3 },
      { from: "2026-12-05", to: "2026-12-05", count: 1 },
      { from: "2026-12-08", to: "2026-12-08", count: 1 },
    ]);
  });

  it("qua ranh giới tháng vẫn liên tiếp", () => {
    expect(
      groupConsecutiveDateKeys(["2026-11-30", "2026-12-01"]),
    ).toHaveLength(1);
  });

  it("nhãn hiển thị MM/DD", () => {
    expect(formatDateSelectionLabel(["2026-12-03"])).toBe("12/03");
    expect(formatDateSelectionLabel(["2026-12-03", "2026-12-04"])).toBe(
      "12/03, 12/04",
    );
    expect(formatDateSelectionLabel(VALID)).toBe(
      "12/01 – 12/03, 12/05, 12/08",
    );
  });

  it("hậu tố tên file", () => {
    expect(buildDaysFileSuffix(["2026-12-03"])).toBe("2026-12-03");
    expect(buildDaysFileSuffix(["2026-12-01", "2026-12-02", "2026-12-03"])).toBe(
      "2026-12-01_2026-12-03",
    );
    expect(buildDaysFileSuffix(VALID)).toBe("2026-12_5_ngay");
    expect(buildDaysFileSuffix([])).toBe("");
  });
});

describe("điều hướng bàn phím & chip", () => {
  it("shiftDateKey qua ranh giới tháng/năm", () => {
    expect(shiftDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDateKey("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("mũi tên nhảy tới ngày có số liệu kế tiếp, không ra khỏi tháng", () => {
    expect(findNextValidDateKey("2026-12-03", 1, VALID)).toBe("2026-12-05");
    expect(findNextValidDateKey("2026-12-05", -1, VALID)).toBe("2026-12-03");
    expect(findNextValidDateKey("2026-12-01", 7, VALID)).toBe("2026-12-08");
    // hết ngày hợp lệ → đứng yên
    expect(findNextValidDateKey("2026-12-08", 1, VALID)).toBe("2026-12-08");
    expect(findNextValidDateKey("2026-12-01", -1, VALID)).toBe("2026-12-01");
  });

  it("removeDateRange gỡ đúng đoạn", () => {
    expect(
      removeDateRange(VALID, "2026-12-01", "2026-12-03"),
    ).toEqual(["2026-12-05", "2026-12-08"]);
  });
});
