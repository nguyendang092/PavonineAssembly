import { beforeEach, describe, expect, it } from "vitest";
import {
  buildMonthDailySummariesFromManual,
  buildViewGroupScopedDailySummary,
  clearDailySummaryCache,
} from "./buildS90dFromManual";
import {
  S90D_MANUAL_ENTRY_CONFIG,
  S95H_MANUAL_ENTRY_CONFIG,
} from "./s90dManualEntryReportConfig";
import {
  buildAllProductSummarySections,
  restrictSectionsToDateKeys,
} from "../../productionReport/productionSummarySections";
import {
  mergeProcessMonthIntoStore,
  normalizeManualStore,
  updateProcessMonthShiftField,
} from "./s90dManualEntries";

const KEYS = ["2026-12-01", "2026-12-02", "2026-12-03"];
const config = S90D_MANUAL_ENTRY_CONFIG;

function storeWith(okByDay) {
  let local = {};
  Object.entries(okByDay).forEach(([dateKey, okQty]) => {
    local = updateProcessMonthShiftField(
      local, dateKey, "PRESS", "press-coded", "08~10", "okQty", okQty, config,
    );
  });
  return mergeProcessMonthIntoStore({}, Object.keys(local), "PRESS", local, config);
}

const build = (store) =>
  buildMonthDailySummariesFromManual({
    store,
    dateKeys: KEYS,
    manualEntryConfig: config,
  });

describe("cache tóm tắt theo ngày", () => {
  beforeEach(() => clearDailySummaryCache());

  it("kết quả y hệt khi không dùng cache (tính lại từ đầu)", () => {
    const store = storeWith({ "2026-12-01": 100, "2026-12-02": 50 });
    const first = build(store);
    clearDailySummaryCache();
    expect(build(store)).toEqual(first);
  });

  it("store chuẩn hóa lại (object mới, nội dung y hệt) → vẫn dùng lại cùng object", () => {
    const store = storeWith({ "2026-12-01": 100, "2026-12-02": 50 });
    const a = build(store);
    const b = build(normalizeManualStore(store, config)); // normalize tạo object mới cho mọi ngày
    a.forEach((summary, i) => expect(b[i]).toBe(summary));
  });

  it("sửa một ngày → chỉ ngày đó được tính lại, các ngày khác giữ nguyên tham chiếu", () => {
    const before = build(storeWith({ "2026-12-01": 100, "2026-12-02": 50 }));
    const after = build(storeWith({ "2026-12-01": 100, "2026-12-02": 70 }));
    expect(after[0]).toBe(before[0]); // 12-01 không đổi
    expect(after[1]).not.toBe(before[1]); // 12-02 đổi
    expect(after[1].processRows[0].okQty).toBe(70);
    expect(after[2]).toBe(before[2]); // ngày trống vẫn cache
  });

  it("bản lọc theo loại được cache theo từng ngày và không lẫn loại", () => {
    const [day] = build(storeWith({ "2026-12-01": 100 }));
    const s65 = buildViewGroupScopedDailySummary(day, "65", config);
    expect(buildViewGroupScopedDailySummary(day, "65", config)).toBe(s65);
    const s55 = buildViewGroupScopedDailySummary(day, "55", config);
    expect(s55).not.toBe(s65);
    expect(s65.processRows[0].okQty).toBe(100);
    expect(s55.processRows[0].okQty).toBe(0);
  });

  it("các hàm lọc/tổng KHÔNG sửa trực tiếp dữ liệu đầu vào (kết quả cache là bất biến)", () => {
    const days = build(storeWith({ "2026-12-01": 100, "2026-12-02": 50 }));
    const deepFreeze = (o) => {
      if (o && typeof o === "object" && !Object.isFrozen(o)) {
        Object.freeze(o);
        Object.values(o).forEach(deepFreeze);
      }
      return o;
    };
    days.forEach(deepFreeze);
    expect(() =>
      buildViewGroupScopedDailySummary(days[0], "65", config),
    ).not.toThrow();
  });

  it("S95H + sections + thu hẹp theo ngày chọn cũng không sửa dữ liệu gốc đã đóng băng", () => {
    const c95 = S95H_MANUAL_ENTRY_CONFIG;
    let local = {};
    ["MC", "PRESS", "HAIRLINE", "ANODIZING", "ASSEMBLY"].forEach((p) => {
      ["s95h65-deco", "s95h55-chassis"].forEach((boardId, i) => {
        KEYS.forEach((d) => {
          local[p] = updateProcessMonthShiftField(
            local[p] ?? {}, d, p, boardId, "08~10", "okQty", 100 + i, c95,
          );
        });
      });
    });
    let store = {};
    Object.entries(local).forEach(([p, byDate]) => {
      store = mergeProcessMonthIntoStore(store, KEYS, p, byDate, c95);
    });
    const days = buildMonthDailySummariesFromManual({
      store, dateKeys: KEYS, manualEntryConfig: c95,
    });
    const deepFreeze = (o) => {
      if (o && typeof o === "object" && !Object.isFrozen(o)) {
        Object.freeze(o);
        Object.values(o).forEach(deepFreeze);
      }
      return o;
    };
    days.forEach(deepFreeze);
    expect(() => {
      const sections = buildAllProductSummarySections({
        monthDailySummaries: days,
        manualEntryConfig: c95,
      });
      expect(sections.length).toBe(4);
      restrictSectionsToDateKeys(sections, KEYS.slice(0, 2), c95);
    }).not.toThrow();
  });
});
