import { get, ref, update } from "@/services/firebase";
import {
  attendanceAnnualLeaveDeductionForLoaiPhep,
  attendanceEffectiveLoaiPhepFromRaw,
} from "./annualLeaveBalanceLookup";
import {
  applyLeaveAggDeductionDeltaTransaction,
  applyLeaveAggDeltasForDayChange,
  buildDerivedMapsFromLeaveAggYear,
  loadLeaveAggYearData,
} from "./attendanceLeaveAgg";
import {
  loadAttendanceRootForYearMonth,
  resolveYearMonthFromDateKey,
} from "./attendanceLeaveScope";
import {
  getCachedAnnualLeaveMonthWorkSummaryByEmpKey,
  invalidateAnnualLeaveMonthWorkSummaryPersistCache,
} from "./annualLeaveMonthWorkSummaryPersistCache";
import {
  indexAnnualLeaveYearByEmpKey,
  resolveAnnualLeaveEmpFirebaseKey,
} from "./annualLeaveEmpKey";
import {
  ANNUAL_LEAVE_EMP,
  ANNUAL_LEAVE_META_KEY,
  ANNUAL_LEAVE_META_MIGRATED,
  ANNUAL_LEAVE_RTDB_ROOT,
} from "./annualLeaveFields";
import { parseAnnualLeaveAdjustment } from "./annualLeaveCalculated";
import { queueSingleEmployeeAnnualLeavePersist } from "./annualLeavePersistQueue";

import {
  touchAnnualLeaveYearMeta,
  loadAttendanceRootForAccrual,
  resolvePersistDerivedMaps,
  resolvePersistDerivedMapsForMonth,
  resolvePersistScopeEmpKeys,
  runAnnualLeaveEmployeePersistTransaction,
  persistAnnualLeaveForEmployeeKeys,
} from "./annualLeavePersistCore";
/** Chuyển bản ghi legacy sang khóa `emp_{mnv}` trên Firebase. */
export async function migrateAnnualLeaveYearToEmpKeys(db, year, yearData) {
  if (!yearData || typeof yearData !== "object") return false;

  const meta = yearData[ANNUAL_LEAVE_META_KEY];
  if (meta?.[ANNUAL_LEAVE_META_MIGRATED] === true) return false;

  const updates = {};
  const basePath = `${ANNUAL_LEAVE_RTDB_ROOT}/${year}`;
  const metaPath = `${basePath}/${ANNUAL_LEAVE_META_KEY}`;

  for (const [recordId, raw] of Object.entries(yearData)) {
    if (recordId === ANNUAL_LEAVE_META_KEY || !raw || typeof raw !== "object") {
      continue;
    }

    const empKey = resolveAnnualLeaveEmpFirebaseKey({ recordId, raw });
    if (!empKey || empKey === recordId) continue;

    updates[`${basePath}/${empKey}`] = { ...raw, id: empKey };
    updates[`${basePath}/${recordId}`] = null;
  }

  const hasMeta = meta && typeof meta === "object";
  if (!hasMeta) {
    if (!Object.keys(updates).length) return false;
    await update(ref(db), updates);
    return true;
  }

  if (!Object.keys(updates).length) {
    await update(ref(db, metaPath), {
      [ANNUAL_LEAVE_META_MIGRATED]: true,
    });
    return true;
  }

  await update(ref(db), {
    ...updates,
    [metaPath]: {
      ...meta,
      [ANNUAL_LEAVE_META_MIGRATED]: true,
    },
  });
  return true;
}

/**
 * Ghi `annualLeave/{year}/emp_{mnv}` từ aggregate điểm danh + phép HR.
 */
export async function persistAnnualLeaveYearFromAttendance(
  db,
  {
    year,
    attendanceRootPath = "attendance",
    updatedBy = "",
    attendanceRootOverride = null,
    rebuildLeaveAgg = false,
  },
) {
  // Tải phép năm song song với aggregate / điểm danh (không phụ thuộc nhau).
  const yearSnapPromise = get(ref(db, `${ANNUAL_LEAVE_RTDB_ROOT}/${year}`));
  const {
    deductionsByEmpKey,
    attendanceMonthlyByEmpKey,
    attendanceRootData: loadedYearAttendance,
  } = await resolvePersistDerivedMaps(db, year, {
    attendanceRootPath,
    attendanceRootOverride,
    rebuildLeaveAgg,
  });

  let yearSnap = await yearSnapPromise;
  let yearData = yearSnap.val();

  if (yearData && typeof yearData === "object") {
    const migrated = await migrateAnnualLeaveYearToEmpKeys(db, year, yearData);
    if (migrated) {
      yearSnap = await get(ref(db, `${ANNUAL_LEAVE_RTDB_ROOT}/${year}`));
      yearData = yearSnap.val();
    }
  }

  if (!yearData || typeof yearData !== "object") {
    return { results: [], appliedCount: 0 };
  }

  const indexed = indexAnnualLeaveYearByEmpKey(yearData);
  // Các tháng accrual luôn nằm trong `year` → điểm danh cả năm vừa tải đã đủ.
  const attendanceRootForAccrual =
    attendanceRootOverride ??
    loadedYearAttendance ??
    (await loadAttendanceRootForAccrual(
      db,
      attendanceRootPath,
      year,
      yearData,
    ));

  return persistAnnualLeaveForEmployeeKeys(db, {
    year,
    yearData,
    empKeys: Object.keys(indexed),
    deductionsByEmpKey,
    attendanceMonthlyByEmpKey,
    attendanceRootPath,
    attendanceRootForAccrual,
    updatedBy,
  });
}

/**
 * Sync phép năm các NV trong phạm vi một tháng — đọc agg + attendance tháng (không cả năm).
 * Dùng sau xóa 1 NV / xóa cả ngày / upload Excel 1 ngày.
 */
export async function persistAnnualLeaveMonthFromAttendance(
  db,
  {
    year,
    yearMonth,
    dateKey = null,
    attendanceRootPath = "attendance",
    updatedBy = "",
    scopeEmpKeySet = null,
    monthAttendanceOverride = null,
    resyncAggFromMonth = false,
    touchYearMeta = true,
  },
) {
  const resolvedYearMonth =
    yearMonth ?? resolveYearMonthFromDateKey(dateKey ?? "");
  if (!resolvedYearMonth) {
    return { results: [], appliedCount: 0, reason: "invalid_year_month" };
  }

  const shouldLoadMonthAttendance =
    monthAttendanceOverride != null || resyncAggFromMonth === true;
  const monthAttendanceData = shouldLoadMonthAttendance
    ? (monthAttendanceOverride ??
      (await loadAttendanceRootForYearMonth(
        db,
        attendanceRootPath,
        resolvedYearMonth,
      )))
    : null;

  const yearSnapPromise = get(ref(db, `${ANNUAL_LEAVE_RTDB_ROOT}/${year}`));
  const { deductionsByEmpKey, attendanceMonthlyByEmpKey } =
    await resolvePersistDerivedMapsForMonth(db, year, resolvedYearMonth, {
      monthAttendanceData,
      updatedBy,
      resyncAggFromMonth,
    });

  const yearSnap = await yearSnapPromise;
  let yearData = yearSnap.val();
  if (!yearData || typeof yearData !== "object") {
    return { results: [], appliedCount: 0, reason: "no_year" };
  }

  if (typeof yearData === "object") {
    const migrated = await migrateAnnualLeaveYearToEmpKeys(db, year, yearData);
    if (migrated) {
      const nextSnap = await get(ref(db, `${ANNUAL_LEAVE_RTDB_ROOT}/${year}`));
      yearData = nextSnap.val();
    }
  }

  const indexed = indexAnnualLeaveYearByEmpKey(yearData);
  const empKeys = resolvePersistScopeEmpKeys(indexed, scopeEmpKeySet);
  if (!empKeys.length) {
    return { results: [], appliedCount: 0, reason: "no_scope" };
  }

  const scopeSet = new Set(empKeys);
  const attendanceRootForAccrual = await loadAttendanceRootForAccrual(
    db,
    attendanceRootPath,
    year,
    yearData,
    { scopeEmpKeySet: scopeSet },
  );

  return persistAnnualLeaveForEmployeeKeys(db, {
    year,
    yearData,
    empKeys: scopeSet,
    deductionsByEmpKey,
    attendanceMonthlyByEmpKey,
    attendanceRootPath,
    attendanceRootForAccrual,
    updatedBy,
    touchYearMeta,
  });
}

/**
 * Cập nhật phép năm một NV sau điểm danh — đọc aggregate thay vì quét cả năm.
 */
export async function persistSingleEmployeeAnnualLeaveFromAttendance(
  db,
  {
    year,
    empKey,
    attendanceRootPath = "attendance",
    updatedBy = "",
    attendanceRootOverride = null,
  },
) {
  const resolvedEmpKey = String(empKey ?? "").trim();
  if (!resolvedEmpKey) {
    return { applied: false, reason: "no_emp_key" };
  }

  const { deductionsByEmpKey, attendanceMonthlyByEmpKey } =
    await resolvePersistDerivedMaps(db, year, {
      attendanceRootPath,
      attendanceRootOverride,
      rebuildLeaveAgg: false,
    });

  const yearSnap = await get(ref(db, `${ANNUAL_LEAVE_RTDB_ROOT}/${year}`));
  const yearData = yearSnap.val();
  if (!yearData || typeof yearData !== "object") {
    return { applied: false, reason: "no_year" };
  }

  const indexed = indexAnnualLeaveYearByEmpKey(yearData);
  const entry = indexed[resolvedEmpKey];
  if (!entry?.raw) {
    return { applied: false, reason: "no_record" };
  }

  const scopeEmpKeySet = new Set([resolvedEmpKey]);
  const attendanceRootForAccrual =
    attendanceRootOverride ??
    (await loadAttendanceRootForAccrual(
      db,
      attendanceRootPath,
      year,
      yearData,
      { scopeEmpKeySet },
    ));

  const { appliedCount, results } = await persistAnnualLeaveForEmployeeKeys(
    db,
    {
      year,
      yearData,
      empKeys: scopeEmpKeySet,
      deductionsByEmpKey,
      attendanceMonthlyByEmpKey,
      attendanceRootPath,
      attendanceRootForAccrual,
      updatedBy,
    },
  );

  if (appliedCount === 0) {
    return { applied: false, reason: "no_change" };
  }

  return { applied: true, state: results[0] };
}

/**
 * Lưu điều chỉnh phép năm + tính lại và ghi đầy đủ used/total/balance lên Firebase.
 */
export async function persistAnnualLeaveEmployeeAdjustment(
  db,
  {
    year,
    empKey,
    raw: _raw,
    adjustment,
    deductionsByEmpKey = {},
    attendanceMonthlyByEmpKey = {},
    monthWorkSummaryByEmpKey = {},
    updatedBy = "",
    attendanceRootPath = "attendance",
  },
) {
  if (!empKey) {
    return { applied: false };
  }

  let resolvedDeductions = deductionsByEmpKey;
  let resolvedMonthly = attendanceMonthlyByEmpKey;
  let resolvedMonthWork = monthWorkSummaryByEmpKey;

  if (
    !resolvedMonthly[empKey] &&
    !(Number(resolvedDeductions[empKey] ?? 0) > 0)
  ) {
    const yearAggData = await loadLeaveAggYearData(db, year);
    const aggMaps = buildDerivedMapsFromLeaveAggYear(yearAggData, year);
    resolvedDeductions = {
      ...resolvedDeductions,
      ...aggMaps.deductionsByEmpKey,
    };
    resolvedMonthly = {
      ...resolvedMonthly,
      ...aggMaps.attendanceMonthlyByEmpKey,
    };

    const yearSnap = await get(ref(db, `${ANNUAL_LEAVE_RTDB_ROOT}/${year}`));
    const yearData = yearSnap.val();
    if (yearData && typeof yearData === "object") {
      const attendanceRootForAccrual = await loadAttendanceRootForAccrual(
        db,
        attendanceRootPath,
        year,
        yearData,
        { scopeEmpKeySet: new Set([empKey]) },
      );
      resolvedMonthWork = {
        ...resolvedMonthWork,
        ...getCachedAnnualLeaveMonthWorkSummaryByEmpKey(
          attendanceRootForAccrual,
          year,
          yearData,
          {
            attendanceRootPath,
            scopeEmpKeySet: new Set([empKey]),
          },
        ),
      };
    }
  }

  const parsedAdj = parseAnnualLeaveAdjustment(adjustment);
  const txResult = await runAnnualLeaveEmployeePersistTransaction(db, {
    year,
    empKey,
    deductionsByEmpKey: resolvedDeductions,
    attendanceMonthlyByEmpKey: resolvedMonthly,
    monthWorkSummaryByEmpKey: resolvedMonthWork,
    applyRawPatch: (current) => ({
      ...current,
      id: empKey,
      [ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_ADJUSTMENT]:
        parsedAdj === 0 ? null : parsedAdj,
    }),
  });

  if (!txResult.applied) {
    return { applied: false, reason: "no_change" };
  }

  await touchAnnualLeaveYearMeta(db, year, updatedBy);
  return { applied: true, state: txResult.state };
}

function annualLeaveDeductionDelta(oldLoaiPhep, newLoaiPhep) {
  return (
    attendanceAnnualLeaveDeductionForLoaiPhep(newLoaiPhep) -
    attendanceAnnualLeaveDeductionForLoaiPhep(oldLoaiPhep)
  );
}

/** Client fallback khi chưa có Cloud Function — delta 1 ngày → agg → persist 1 NV. */
export async function applyAnnualLeaveDeductionDelta(
  db,
  {
    year,
    attendanceRootPath = "attendance",
    updatedBy = "",
    dateKey = "",
    oldRecord = null,
    newRecord = null,
    oldLoaiPhep = "",
    newLoaiPhep = "",
  },
) {
  const oldLp = oldRecord
    ? attendanceEffectiveLoaiPhepFromRaw(oldRecord)
    : String(oldLoaiPhep ?? "").trim();
  const newLp = newRecord
    ? attendanceEffectiveLoaiPhepFromRaw(newRecord)
    : String(newLoaiPhep ?? "").trim();
  const delta = annualLeaveDeductionDelta(oldLp, newLp);

  const sourceRecord = oldRecord ?? newRecord;
  const empKey = resolveAnnualLeaveEmpFirebaseKey({
    recordId: sourceRecord?.id,
    raw: sourceRecord,
    mnv: sourceRecord?.mnv,
  });

  if (empKey && year) {
    invalidateAnnualLeaveMonthWorkSummaryPersistCache({
      year,
      attendanceRootPath,
      empKeys: [empKey],
    });
  }

  if (delta === 0) return { applied: false, reason: "no_delta", delta: 0 };

  if (empKey && dateKey) {
    await applyLeaveAggDeductionDeltaTransaction(db, {
      year,
      empKey,
      dateKey,
      delta,
      updatedBy,
    });
    queueSingleEmployeeAnnualLeavePersist(
      db,
      {
        year,
        empKey,
        attendanceRootPath,
        updatedBy,
      },
      persistSingleEmployeeAnnualLeaveFromAttendance,
    );
    return {
      applied: true,
      reason: "queued",
      delta,
    };
  }

  if (empKey) {
    const single = await persistSingleEmployeeAnnualLeaveFromAttendance(db, {
      year,
      empKey,
      attendanceRootPath,
      updatedBy,
    });
    return {
      applied: single.applied,
      reason: single.reason,
      delta,
    };
  }

  const yearMonth = resolveYearMonthFromDateKey(dateKey);
  if (yearMonth) {
    const { appliedCount } = await persistAnnualLeaveMonthFromAttendance(db, {
      year,
      yearMonth,
      dateKey,
      attendanceRootPath,
      updatedBy,
    });
    return {
      applied: appliedCount > 0,
      reason: appliedCount > 0 ? undefined : "no_change",
      delta,
    };
  }

  return { applied: false, reason: "no_target", delta };
}

export {
  applyLeaveAggDeltasForDayChange,
  invalidateAnnualLeaveMonthWorkSummaryPersistCache,
};
