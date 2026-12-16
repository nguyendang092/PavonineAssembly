import { describe, expect, it } from "vitest";
import { R9J_MANUAL_ENTRY_CONFIG } from "../s90d/lib/s90dManualEntryReportConfig";
import { normalizeManualStore } from "../s90d/lib/s90dManualEntries";
import {
  applyMonthSliceIfChanged,
  buildMonthMetaOnlyPatch,
  parseManualEntriesSnapshot,
} from "./manualEntriesFirebase";

describe("parseManualEntriesSnapshot", () => {
  it("preserves R9J ASSEMBLY board data when normalized with R9J config", () => {
    const firebaseRaw = {
      _meta: { updatedAt: 1_700_000_000_000 },
      "2026-08-01": {
        ASSEMBLY: {
          boards: [
            {
              id: "r9j65",
              label: "R9J65",
              productCode: "R9J65",
              shifts: {
                "08~10": {
                  okQty: 88,
                  ngQty: 0,
                  defects: {},
                  defectImages: {},
                },
              },
            },
          ],
        },
      },
    };

    const store = normalizeManualStore(
      parseManualEntriesSnapshot(firebaseRaw),
      R9J_MANUAL_ENTRY_CONFIG,
    );

    const boards = store["2026-08-01"]?.ASSEMBLY?.boards ?? [];
    // Bảng cũ chưa chia Type (r9j65) được dồn vào R9J65 · TOP; BOTTOM bắt đầu trống.
    expect(
      boards.find((board) => board.id === "r9j65-codetop")?.shifts["08~10"].okQty,
    ).toBe(88);
    expect(
      boards.find((board) => board.id === "r9j65-codebottom")?.shifts["08~10"].okQty,
    ).toBe(0);
  });
});

describe("applyMonthSliceIfChanged", () => {
  it("skips merge when month checksum is unchanged", () => {
    const store = {
      "2026-08-01": { PRESS: { boards: [] } },
    };
    const monthSlice = { "2026-08-01": store["2026-08-01"] };
    const result = applyMonthSliceIfChanged(store, "2026-08", monthSlice);
    expect(result.changed).toBe(false);
    expect(result.store).toBe(store);
  });
});

describe("buildMonthMetaOnlyPatch", () => {
  it("writes checksum meta for touched months", () => {
    const store = {
      "2026-08-01": { PRESS: { boards: [{ id: "a", shifts: {} }] } },
    };
    const patch = buildMonthMetaOnlyPatch(store, ["2026-08"]);
    expect(patch["_meta/months/2026-08/checksum"]).toEqual(expect.any(String));
    expect(patch["_meta/months/2026-08/updatedAt"]).toEqual(expect.any(Number));
  });
});
