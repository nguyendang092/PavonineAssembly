import { afterEach, describe, expect, it, vi } from "vitest";
import { createInitialMcDefectForm } from "./constants";

describe("createInitialMcDefectForm", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("lấy ngày hôm nay theo giờ máy, kể cả sáng sớm", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 24, 6, 30, 0));
    expect(createInitialMcDefectForm().date).toBe("2026-12-24");
  });

  it("tính lại mỗi lần gọi và trả object mới", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 24, 23, 59, 0));
    const a = createInitialMcDefectForm();
    vi.setSystemTime(new Date(2026, 11, 25, 0, 1, 0));
    const b = createInitialMcDefectForm();
    expect(a.date).toBe("2026-12-24");
    expect(b.date).toBe("2026-12-25");
    expect(a).not.toBe(b);
    expect(b).toMatchObject({
      department: "MC",
      errorType: "Poorwork",
      employee: "",
    });
  });
});
