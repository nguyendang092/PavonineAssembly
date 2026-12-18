import { describe, expect, it } from "vitest";
import { mapWithConcurrency } from "./mapWithConcurrency";

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

describe("mapWithConcurrency", () => {
  it("giữ thứ tự kết quả dù tác vụ xong lệch nhau", async () => {
    const out = await mapWithConcurrency([30, 5, 15, 0], 3, async (ms, i) => {
      await delay(ms);
      return i;
    });
    expect(out).toEqual([0, 1, 2, 3]);
  });

  it("không chạy quá giới hạn song song", async () => {
    let running = 0;
    let peak = 0;
    await mapWithConcurrency(Array.from({ length: 10 }, (_, i) => i), 3, async () => {
      running += 1;
      peak = Math.max(peak, running);
      await delay(2);
      running -= 1;
    });
    expect(peak).toBe(3);
  });

  it("mảng rỗng trả mảng rỗng", async () => {
    expect(await mapWithConcurrency([], 4, async () => 1)).toEqual([]);
  });

  it("reject khi một tác vụ lỗi", async () => {
    await expect(
      mapWithConcurrency([1, 2], 2, async (n) => {
        if (n === 2) throw new Error("boom");
        return n;
      }),
    ).rejects.toThrow("boom");
  });
});
