/**
 * Lõi ghi phép năm từ điểm danh: so sánh trạng thái, dựng payload, nạp dữ liệu điểm danh,
 * ghi theo lô / transaction. Tách từ annualLeaveAttendanceSync.js (API công khai vẫn ở đó).
 */
import {
  endAt,
  get,
  query,
  orderByKey,
  ref,
  runTransaction,
  startAt,
  update,
} from "@/services/firebase";
import {
  buildDerivedMapsFromLeaveAggYear,
  leaveAggYearHasEmployeeData,
  loadLeaveAggYearData,
  rebuildLeaveAggYearFromAttendance,
  syncLeaveAggMonthSliceFromAttendance,
} from "./attendanceLeaveAgg";
import {
  computeLiveAnnualLeaveState,
  resolveEffectiveMonthlyLeaveUsage,
  resolveStoredMonthlyLeaveUsage,
  sumAnnualLeaveMonthlyUsageValues,
} from "./annualLeaveDerived";
import {
  listAnnualLeaveAccrualYearMonths,
  resolveAccrualYearMonthsAttendanceRange,
} from "./annualLeavePayrollAccrual";
import { getCachedAnnualLeaveMonthWorkSummaryByEmpKey } from "./annualLeaveMonthWorkSummaryPersistCache";
import { indexAnnualLeaveYearByEmpKey } from "./annualLeaveEmpKey";
import {
  buildAttendanceProfileByEmpKey,
  resolveAnnualLeaveRawWithProfiles,
} from "./annualLeaveRawProfile";
import {
  ANNUAL_LEAVE_EMP,
  ANNUAL_LEAVE_META_KEY,
  ANNUAL_LEAVE_RTDB_ROOT,
} from "./annualLeaveFields";
import {
  normalizeAnnualLeaveStartWorkingDate,
  parseAnnualLeaveNumber,
  resolveAnnualLeaveYearAsOfDateKey,
  roundAnnualLeaveHours,
} from "./annualLeaveCalculated";

export function needsPersistUpdate(raw, state, { monthValues = null } = {}) {
  const prevUsed = parseAnnualLeaveNumber(
    raw[ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_USED],
  );
  const prevAttendance = parseAnnualLeaveNumber(
    raw[ANNUAL_LEAVE_EMP.ATTENDANCE_ANNUAL_LEAVE_USED],
  );
  const prevHr = parseAnnualLeaveNumber(
    raw[ANNUAL_LEAVE_EMP.HR_ANNUAL_LEAVE_USED],
  );
  const prevBalance = parseAnnualLeaveNumber(raw[ANNUAL_LEAVE_EMP.BALANCE]);
  const prevCurrentYear = parseAnnualLeaveNumber(
    raw[ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_CURRENT_YEAR],
  );
  const prevTotal = parseAnnualLeaveNumber(
    raw[ANNUAL_LEAVE_EMP.TOTAL_ANNUAL_LEAVE],
  );
  const normalizedStart = normalizeAnnualLeaveStartWorkingDate(
    raw[ANNUAL_LEAVE_EMP.START_WORKING_DATE],
  );
  const prevStart = String(
    raw[ANNUAL_LEAVE_EMP.START_WORKING_DATE] ?? "",
  ).trim();

  if (Array.isArray(monthValues) && monthValues.length === 12) {
    const prevMonthly = resolveStoredMonthlyLeaveUsage(raw);
    const nextMonthly = monthValues.map((value) =>
      roundAnnualLeaveHours(parseAnnualLeaveNumber(value)),
    );
    if (
      !prevMonthly ||
      nextMonthly.some((value, index) => value !== prevMonthly[index])
    ) {
      return true;
    }
  }

  return (
    state.used !== prevUsed ||
    state.attendanceUsed !== prevAttendance ||
    state.hrUsed !== prevHr ||
    state.balance !== prevBalance ||
    state.annualLeaveCurrentYear !== prevCurrentYear ||
    state.totalAnnualLeave !== prevTotal ||
    (normalizedStart && normalizedStart !== prevStart) ||
    raw[ANNUAL_LEAVE_EMP.HR_ANNUAL_LEAVE_USED] == null
  );
}

export function buildAnnualLeavePersistPayload(
  empKey,
  raw,
  state,
  { monthValues = null } = {},
) {
  const normalizedStart = normalizeAnnualLeaveStartWorkingDate(
    raw[ANNUAL_LEAVE_EMP.START_WORKING_DATE],
  );
  const prevStart = String(
    raw[ANNUAL_LEAVE_EMP.START_WORKING_DATE] ?? "",
  ).trim();

  const payload = {
    id: empKey,
    ...(normalizedStart && normalizedStart !== prevStart
      ? { [ANNUAL_LEAVE_EMP.START_WORKING_DATE]: normalizedStart }
      : {}),
    [ANNUAL_LEAVE_EMP.HR_ANNUAL_LEAVE_USED]: state.hrUsed,
    [ANNUAL_LEAVE_EMP.ATTENDANCE_ANNUAL_LEAVE_USED]: state.attendanceUsed,
    [ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_USED]: state.used,
    [ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_CURRENT_YEAR]: state.annualLeaveCurrentYear,
    [ANNUAL_LEAVE_EMP.TOTAL_ANNUAL_LEAVE]: state.totalAnnualLeave,
    [ANNUAL_LEAVE_EMP.BALANCE]: state.balance,
  };

  if (Array.isArray(monthValues) && monthValues.length === 12) {
    payload[ANNUAL_LEAVE_EMP.MONTHLY_LEAVE_USAGE] = monthValues.map((value) =>
      roundAnnualLeaveHours(parseAnnualLeaveNumber(value)),
    );
  }

  return payload;
}

export async function touchAnnualLeaveYearMeta(db, year, updatedBy = "") {
  const metaRef = ref(
    db,
    `${ANNUAL_LEAVE_RTDB_ROOT}/${year}/${ANNUAL_LEAVE_META_KEY}`,
  );
  const snap = await get(metaRef);
  if (!snap.exists()) return;
  await update(metaRef, {
    updatedAt: new Date().toISOString(),
    ...(updatedBy ? { updatedBy } : {}),
  });
}

/**
 * Chỉ tải các ngày của `year` (key YYYY-MM-DD) — các hàm dựng leave agg đều
 * lọc theo năm, nên không cần kéo toàn bộ lịch sử chấm công về.
 */
export async function loadAttendanceRootData(db, attendanceRootPath, year) {
  const yearQuery = query(
    ref(db, attendanceRootPath),
    orderByKey(),
    startAt(`${year}-01-01`),
    endAt(`${year}-12-31`),
  );
  const rootSnap = await get(yearQuery);
  return rootSnap.val();
}

/** Chỉ tải các ngày trong khoảng accrual giờ công — tránh get() cả năm. */
export async function loadAttendanceRootForAccrual(
  db,
  attendanceRootPath,
  year,
  yearData,
  { scopeEmpKeySet = null } = {},
) {
  const yearMonths = listAnnualLeaveAccrualYearMonths(yearData, year, {
    scopeEmpKeySet,
  });
  const range = resolveAccrualYearMonthsAttendanceRange(yearMonths);
  if (!range) return null;

  const accrualQuery = query(
    ref(db, attendanceRootPath),
    orderByKey(),
    startAt(range.startAt),
    endAt(range.endAt),
  );
  const snap = await get(accrualQuery);
  return snap.val();
}

export async function resolvePersistDerivedMaps(
  db,
  year,
  {
    attendanceRootPath = "attendance",
    attendanceRootOverride = null,
    rebuildLeaveAgg = false,
  },
) {
  let attendanceRootData = attendanceRootOverride;

  if (rebuildLeaveAgg && attendanceRootData == null) {
    attendanceRootData = await loadAttendanceRootData(
      db,
      attendanceRootPath,
      year,
    );
  }

  if (rebuildLeaveAgg && attendanceRootData) {
    await rebuildLeaveAggYearFromAttendance(db, {
      year,
      attendanceRootData,
    });
  }

  let yearAggData = await loadLeaveAggYearData(db, year);
  if (!leaveAggYearHasEmployeeData(yearAggData)) {
    if (attendanceRootData == null) {
      attendanceRootData = await loadAttendanceRootData(
        db,
        attendanceRootPath,
        year,
      );
    }
    if (attendanceRootData) {
      await rebuildLeaveAggYearFromAttendance(db, {
        year,
        attendanceRootData,
      });
      yearAggData = await loadLeaveAggYearData(db, year);
    }
  }

  return {
    yearAggData,
    // Điểm danh cả năm đã tải (nếu có) — tái dùng cho accrual, khỏi tải lần 2.
    attendanceRootData,
    ...buildDerivedMapsFromLeaveAggYear(yearAggData, year),
  };
}

export async function resolvePersistDerivedMapsForMonth(
  db,
  year,
  yearMonth,
  { monthAttendanceData = null, updatedBy = "", resyncAggFromMonth = false },
) {
  let yearAggData = await loadLeaveAggYearData(db, year);

  const shouldSyncMonthSlice =
    monthAttendanceData &&
    typeof monthAttendanceData === "object" &&
    (resyncAggFromMonth || !leaveAggYearHasEmployeeData(yearAggData));

  if (shouldSyncMonthSlice) {
    await syncLeaveAggMonthSliceFromAttendance(db, {
      year,
      yearMonth,
      monthAttendanceData,
      updatedBy,
    });
    yearAggData = await loadLeaveAggYearData(db, year);
  }

  return {
    yearAggData,
    ...buildDerivedMapsFromLeaveAggYear(yearAggData, year),
  };
}

export function resolvePersistScopeEmpKeys(indexed, scopeEmpKeySet) {
  if (scopeEmpKeySet instanceof Set && scopeEmpKeySet.size > 0) {
    return [...scopeEmpKeySet].filter((empKey) => indexed[empKey]?.raw);
  }
  return Object.keys(indexed);
}

export function buildPersistContextMaps({
  deductionsByEmpKey,
  attendanceMonthlyByEmpKey,
  monthWorkSummaryByEmpKey,
  empKey,
}) {
  return {
    deductionsByEmpKey,
    attendanceMonthlyByEmpKey,
    monthWorkSummaryByEmpKey: {
      [empKey]: monthWorkSummaryByEmpKey[empKey] ?? null,
    },
  };
}

export function persistStateFromPayload(payload) {
  return {
    hrUsed: parseAnnualLeaveNumber(
      payload?.[ANNUAL_LEAVE_EMP.HR_ANNUAL_LEAVE_USED],
    ),
    attendanceUsed: parseAnnualLeaveNumber(
      payload?.[ANNUAL_LEAVE_EMP.ATTENDANCE_ANNUAL_LEAVE_USED],
    ),
    used: parseAnnualLeaveNumber(payload?.[ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_USED]),
    balance: parseAnnualLeaveNumber(payload?.[ANNUAL_LEAVE_EMP.BALANCE]),
    totalAnnualLeave: parseAnnualLeaveNumber(
      payload?.[ANNUAL_LEAVE_EMP.TOTAL_ANNUAL_LEAVE],
    ),
    annualLeaveCurrentYear: parseAnnualLeaveNumber(
      payload?.[ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_CURRENT_YEAR],
    ),
  };
}

export function resolveAnnualLeaveEmployeePersistWrite(
  raw,
  empKey,
  year,
  {
    deductionsByEmpKey = {},
    attendanceMonthlyByEmpKey = {},
    monthWorkSummaryByEmpKey = {},
  },
  { applyRawPatch = null } = {},
) {
  if (!raw || typeof raw !== "object") return null;

  const mergedRaw =
    typeof applyRawPatch === "function" ? applyRawPatch(raw) : raw;
  if (!mergedRaw || typeof mergedRaw !== "object") return null;

  const monthValues = resolveEffectiveMonthlyLeaveUsage(
    mergedRaw,
    null,
    year,
    attendanceMonthlyByEmpKey[empKey],
  );
  const state = computePersistStateForRaw(
    mergedRaw,
    empKey,
    year,
    buildPersistContextMaps({
      deductionsByEmpKey,
      attendanceMonthlyByEmpKey,
      monthWorkSummaryByEmpKey,
      empKey,
    }),
  );

  if (
    !needsPersistUpdate(mergedRaw, state, {
      monthValues:
        attendanceMonthlyByEmpKey[empKey] != null ? monthValues : null,
    })
  ) {
    return null;
  }

  const payload = buildAnnualLeavePersistPayload(empKey, mergedRaw, state, {
    monthValues: attendanceMonthlyByEmpKey[empKey] != null ? monthValues : null,
  });
  if (typeof applyRawPatch === "function") {
    payload[ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_ADJUSTMENT] =
      mergedRaw[ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_ADJUSTMENT] ?? null;
  }

  return {
    payload,
    state: {
      hrUsed: state.hrUsed,
      attendanceUsed: state.attendanceUsed,
      used: state.used,
      balance: state.balance,
      totalAnnualLeave: state.totalAnnualLeave,
      annualLeaveCurrentYear: state.annualLeaveCurrentYear,
    },
  };
}

export function isSamePersistValue(a, b) {
  if (a === b) return true;
  if (a == null && b == null) return true;
  if (
    a == null ||
    b == null ||
    typeof a !== "object" ||
    typeof b !== "object"
  ) {
    return false;
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Multi-path update theo TỪNG TRƯỜNG đã đổi (`annualLeave/{y}/{emp}/{field}`):
 * - không ghi đè cả node → không làm mất chỉnh sửa người khác ghi cùng lúc;
 * - payload nhỏ → mọi máy đang mở trang chỉ nhận phần thay đổi.
 * `baseRaw` = bản đang lưu; `raw` = bản đã bổ sung hồ sơ từ điểm danh.
 */
export function buildAnnualLeaveBatchPersistUpdates(year, writesByEmpKey) {
  const updates = {};
  for (const [empKey, { payload, raw, baseRaw }] of Object.entries(
    writesByEmpKey,
  )) {
    if (!empKey || !payload) continue;
    const stored = baseRaw && typeof baseRaw === "object" ? baseRaw : {};
    const next = {
      ...(raw && typeof raw === "object" ? raw : {}),
      ...payload,
    };
    for (const [field, value] of Object.entries(next)) {
      if (value === undefined || isSamePersistValue(stored[field], value)) {
        continue;
      }
      updates[`${ANNUAL_LEAVE_RTDB_ROOT}/${year}/${empKey}/${field}`] = value;
    }
  }
  return updates;
}

/**
 * Ghi `annualLeave/{year}/{empKey}` bằng transaction — retry khi conflict, tránh ghi đè.
 */
export async function runAnnualLeaveEmployeePersistTransaction(
  db,
  {
    year,
    empKey,
    deductionsByEmpKey = {},
    attendanceMonthlyByEmpKey = {},
    monthWorkSummaryByEmpKey = {},
    applyRawPatch = null,
  },
) {
  const empRef = ref(db, `${ANNUAL_LEAVE_RTDB_ROOT}/${year}/${empKey}`);

  const tx = await runTransaction(empRef, (current) => {
    if (!current || typeof current !== "object") return undefined;

    const write = resolveAnnualLeaveEmployeePersistWrite(
      current,
      empKey,
      year,
      {
        deductionsByEmpKey,
        attendanceMonthlyByEmpKey,
        monthWorkSummaryByEmpKey,
      },
      { applyRawPatch },
    );
    if (!write) return undefined;

    return {
      ...current,
      ...write.payload,
    };
  });

  if (!tx.committed) {
    return { applied: false, reason: "no_change" };
  }

  const persisted = tx.snapshot.val();
  return {
    applied: true,
    state: persistStateFromPayload(persisted),
  };
}

export async function persistAnnualLeaveForEmployeeKeys(
  db,
  {
    year,
    yearData,
    empKeys,
    deductionsByEmpKey,
    attendanceMonthlyByEmpKey,
    attendanceRootPath,
    attendanceRootForAccrual,
    updatedBy = "",
    touchYearMeta = true,
  },
) {
  const indexed = indexAnnualLeaveYearByEmpKey(yearData);
  const scopeEmpKeySet =
    empKeys instanceof Set ? empKeys : new Set(empKeys ?? []);
  const scopedIndexed =
    scopeEmpKeySet.size > 0
      ? Object.fromEntries(
          [...scopeEmpKeySet]
            .filter((empKey) => indexed[empKey])
            .map((empKey) => [empKey, indexed[empKey]]),
        )
      : indexed;

  const monthWorkSummaryByEmpKey = getCachedAnnualLeaveMonthWorkSummaryByEmpKey(
    attendanceRootForAccrual,
    year,
    yearData,
    {
      attendanceRootPath,
      scopeEmpKeySet: scopeEmpKeySet.size > 0 ? scopeEmpKeySet : null,
    },
  );

  const attendanceProfiles = buildAttendanceProfileByEmpKey(
    attendanceRootForAccrual,
    scopeEmpKeySet.size > 0 ? scopeEmpKeySet : null,
  );

  const results = [];
  const pendingWrites = {};

  for (const [empKey, { raw }] of Object.entries(scopedIndexed)) {
    const enrichedRaw = resolveAnnualLeaveRawWithProfiles(
      raw,
      empKey,
      attendanceProfiles,
    );
    const write = resolveAnnualLeaveEmployeePersistWrite(
      enrichedRaw,
      empKey,
      year,
      {
        deductionsByEmpKey,
        attendanceMonthlyByEmpKey,
        monthWorkSummaryByEmpKey,
      },
    );
    if (!write) continue;
    pendingWrites[empKey] = { ...write, raw: enrichedRaw, baseRaw: raw };
  }

  const changedEmpKeys = Object.keys(pendingWrites);
  if (changedEmpKeys.length === 0) {
    return { results, appliedCount: 0 };
  }

  if (changedEmpKeys.length === 1) {
    const empKey = changedEmpKeys[0];
    const txResult = await runAnnualLeaveEmployeePersistTransaction(db, {
      year,
      empKey,
      deductionsByEmpKey,
      attendanceMonthlyByEmpKey,
      monthWorkSummaryByEmpKey,
    });

    if (txResult.applied) {
      results.push({
        recordId: empKey,
        empKey,
        hrUsed: txResult.state.hrUsed,
        attendanceUsed: txResult.state.attendanceUsed,
        newUsed: txResult.state.used,
        balance: txResult.state.balance,
      });
      if (touchYearMeta) {
        await touchAnnualLeaveYearMeta(db, year, updatedBy);
      }
    }

    return { results, appliedCount: results.length };
  }

  await update(
    ref(db),
    buildAnnualLeaveBatchPersistUpdates(year, pendingWrites),
  );

  for (const empKey of changedEmpKeys) {
    const { state } = pendingWrites[empKey];
    results.push({
      recordId: empKey,
      empKey,
      hrUsed: state.hrUsed,
      attendanceUsed: state.attendanceUsed,
      newUsed: state.used,
      balance: state.balance,
    });
  }

  if (touchYearMeta) {
    await touchAnnualLeaveYearMeta(db, year, updatedBy);
  }

  return { results, appliedCount: results.length };
}

function computePersistStateForRaw(
  raw,
  empKey,
  year,
  {
    deductionsByEmpKey = {},
    attendanceMonthlyByEmpKey = {},
    monthWorkSummaryByEmpKey = {},
  },
) {
  const storedMonthly = resolveStoredMonthlyLeaveUsage(raw);
  const monthValues = resolveEffectiveMonthlyLeaveUsage(
    raw,
    null,
    year,
    attendanceMonthlyByEmpKey[empKey],
  );
  const monthlySum = sumAnnualLeaveMonthlyUsageValues(monthValues);
  const hasStored = storedMonthly != null;
  const hasAttendanceMonthly = attendanceMonthlyByEmpKey[empKey] != null;
  const usedFromMonthlySum =
    hasStored || hasAttendanceMonthly ? monthlySum : null;
  const liveAttendanceUsed =
    usedFromMonthlySum ?? deductionsByEmpKey[empKey] ?? 0;
  return computeLiveAnnualLeaveState(raw, liveAttendanceUsed, year, {
    usedFromMonthlySum,
    monthWorkSummaryByYearMonth: monthWorkSummaryByEmpKey[empKey] ?? null,
    asOfDateKey: resolveAnnualLeaveYearAsOfDateKey(year),
  });
}
