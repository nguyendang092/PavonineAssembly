import { buildPayrollMonthDayChunkFromRaw } from "@/domain/hr/buildPayrollDayFromRaw";
import {
  buildMonthlyRuleSummary,
  pickPayrollMonthlyTimesheetTotalWorkColumns,
} from "@/features/payroll/timesheet/payrollMonthlyRuleSummary";
import {
  resolvePayrollMonthEmployeeProfileForSummary,
} from "@/features/payroll/timesheet/payrollMonthlyGridData";
import {
  annualLeaveMonthUsesPayrollHalfAccrualRule,
} from "./annualLeaveFields";
import {
  isStartWorkingDateInCalendarMonth,
  isStartWorkingDateInCalendarYear,
  normalizeAnnualLeaveStartWorkingDate,
  resolveAnnualLeaveAccrualMonthRange,
} from "./annualLeaveCalculated";
import { ANNUAL_LEAVE_EMP } from "./annualLeaveFields";
import {
  indexAnnualLeaveYearByEmpKey,
  resolvePayrollMonthRowIdFromAnnualLeaveEmpKey,
} from "./annualLeaveEmpKey";

/** `yyyy-mm` của tháng có ngày vào làm trong năm `year`. */
export function resolveJoinYearMonthKey(startWorkingDate, year) {
  const normalized = normalizeAnnualLeaveStartWorkingDate(startWorkingDate);
  if (!normalized) return null;
  const m = normalized.match(/^(\d{4})-(\d{2})/);
  if (!m) return null;
  const y = Number(year);
  if (!Number.isFinite(y) || Number(m[1]) !== y) return null;
  return `${m[1]}-${m[2]}`;
}

/** Tất cả ngày lịch trong `yyyy-mm`. */
export function listCalendarDateKeysForYearMonth(yearMonth) {
  const text = String(yearMonth ?? "").trim();
  const m = text.match(/^(\d{4})-(\d{2})$/);
  if (!m) return [];
  const y = Number(m[1]);
  const mo = Number(m[2]);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || mo < 1 || mo > 12) {
    return [];
  }
  const dayCount = new Date(y, mo, 0).getDate();
  return Array.from({ length: dayCount }, (_, i) => {
    const day = i + 1;
    return `${y}-${String(mo).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  });
}

/** Các tháng `yyyy-mm` cần lưới giờ công để kiểm tra +1 phép. */
export function collectAccrualYearMonthsForYear(indexed, year) {
  const months = new Set();
  const y = Number(year);
  if (!Number.isFinite(y) || !indexed) return months;

  for (const { raw } of Object.values(indexed)) {
    const startWorkingDate = normalizeAnnualLeaveStartWorkingDate(
      raw?.[ANNUAL_LEAVE_EMP.START_WORKING_DATE],
    );
    const range = resolveAnnualLeaveAccrualMonthRange(startWorkingDate, y);
    if (!range) continue;

    const newJoinerInYear =
      startWorkingDate &&
      isStartWorkingDateInCalendarYear(startWorkingDate, y);
    for (
      let monthIndex = range.startMonth;
      monthIndex <= range.endMonth;
      monthIndex += 1
    ) {
      const yearMonth = `${y}-${String(monthIndex + 1).padStart(2, "0")}`;
      if (annualLeaveMonthUsesPayrollHalfAccrualRule(y, monthIndex)) {
        months.add(yearMonth);
        continue;
      }
      if (
        newJoinerInYear &&
        isStartWorkingDateInCalendarMonth(startWorkingDate, y, monthIndex)
      ) {
        months.add(yearMonth);
      }
    }
  }
  return months;
}

/** Danh sách `yyyy-mm` cần tải điểm danh cho tính phép năm. */
export function listAnnualLeaveAccrualYearMonths(
  yearData,
  year,
  { scopeEmpKeySet = null, throughMonthIndex = null } = {},
) {
  if (!yearData || typeof yearData !== "object") return [];
  const y = Number(year);
  const indexed = indexAnnualLeaveYearByEmpKey(yearData);
  const months = new Set();

  for (const [empKey, { raw }] of Object.entries(indexed)) {
    if (
      scopeEmpKeySet instanceof Set &&
      scopeEmpKeySet.size > 0 &&
      !scopeEmpKeySet.has(empKey)
    ) {
      continue;
    }

    const startWorkingDate = normalizeAnnualLeaveStartWorkingDate(
      raw?.[ANNUAL_LEAVE_EMP.START_WORKING_DATE],
    );
    const range = resolveAnnualLeaveAccrualMonthRange(startWorkingDate, y);
    if (!range) continue;

    const newJoinerInYear =
      startWorkingDate &&
      isStartWorkingDateInCalendarYear(startWorkingDate, y);
    const endMonth =
      throughMonthIndex != null && Number.isFinite(Number(throughMonthIndex))
        ? Math.min(range.endMonth, Number(throughMonthIndex))
        : range.endMonth;

    for (
      let monthIndex = range.startMonth;
      monthIndex <= endMonth;
      monthIndex += 1
    ) {
      const yearMonth = `${y}-${String(monthIndex + 1).padStart(2, "0")}`;
      if (annualLeaveMonthUsesPayrollHalfAccrualRule(y, monthIndex)) {
        months.add(yearMonth);
        continue;
      }
      if (
        newJoinerInYear &&
        isStartWorkingDateInCalendarMonth(startWorkingDate, y, monthIndex)
      ) {
        months.add(yearMonth);
      }
    }
  }

  return [...months].sort();
}

/** Khoảng ngày RTDB điểm danh bao trùm các tháng tính phép. */
export function resolveAccrualYearMonthsAttendanceRange(yearMonths) {
  if (!yearMonths?.length) return null;
  const sorted = [...yearMonths].sort();
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const m = last.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  if (!Number.isFinite(y) || !Number.isFinite(mo)) return null;
  const lastDay = new Date(y, mo, 0).getDate();
  return {
    startAt: `${first}-01`,
    endAt: `${last}-${String(lastDay).padStart(2, "0")}`,
  };
}

/** Gom snapshot điểm danh — ưu tiên tháng accrual tải đủ (giống lưới giờ công). */
export function mergeAttendanceRootsForPayrollAccrual(
  scopedRoot,
  accrualMonthRoot,
) {
  if (!accrualMonthRoot || typeof accrualMonthRoot !== "object") {
    return scopedRoot ?? null;
  }
  if (!scopedRoot || typeof scopedRoot !== "object") {
    return accrualMonthRoot;
  }
  return { ...scopedRoot, ...accrualMonthRoot };
}

/**
 * Chunk ngày theo từng snapshot điểm danh — mỗi ngày chỉ parse MỘT lần cho mọi
 * nhân viên (trước đây parse lại toàn bộ ngày cho từng NV → O(NV × ngày × NV)).
 * Khóa WeakMap = object snapshot: snapshot mới (tải lại) tự có cache mới.
 * @type {WeakMap<object, Map<string, object | null>>}
 */
const dayChunkCacheBySnapshot = new WeakMap();

function getSnapshotDayChunk(attendanceRoot, attendanceRootPath, dateKey) {
  let byDate = dayChunkCacheBySnapshot.get(attendanceRoot);
  if (!byDate) {
    byDate = new Map();
    dayChunkCacheBySnapshot.set(attendanceRoot, byDate);
  }
  const cacheKey = `${attendanceRootPath}\0${dateKey}`;
  if (byDate.has(cacheKey)) return byDate.get(cacheKey);

  const raw = attendanceRoot[dateKey];
  const chunk = raw
    ? buildPayrollMonthDayChunkFromRaw(raw, dateKey, { attendanceRootPath }) ??
      null
    : null;
  byDate.set(cacheKey, chunk);
  return chunk;
}

/** Index `emp_{mnv}` của một snapshot năm — dùng chung cho mọi NV trong lượt tính. */
const indexedYearBySnapshot = new WeakMap();

function indexYearDataOnce(yearData) {
  let indexed = indexedYearBySnapshot.get(yearData);
  if (!indexed) {
    indexed = indexAnnualLeaveYearByEmpKey(yearData);
    indexedYearBySnapshot.set(yearData, indexed);
  }
  return indexed;
}

function buildDayChunkMapForYearMonths(
  attendanceRoot,
  attendanceRootPath,
  yearMonths,
) {
  const map = new Map();
  if (
    !attendanceRoot ||
    typeof attendanceRoot !== "object" ||
    !yearMonths?.size
  ) {
    return map;
  }

  for (const yearMonth of yearMonths) {
    for (const dateKey of listCalendarDateKeysForYearMonth(yearMonth)) {
      const chunk = getSnapshotDayChunk(
        attendanceRoot,
        attendanceRootPath,
        dateKey,
      );
      if (chunk) map.set(dateKey, chunk);
    }
  }
  return map;
}

/**
 * Khối TỔNG lưới tháng giờ công — dùng kiểm +1 phép theo ½ ngày thực tế làm việc.
 */
export function buildAnnualLeaveMonthWorkSummary(
  dayChunkMap,
  yearMonth,
  empKey,
  startWorkingDate = "",
) {
  if (!dayChunkMap || !empKey) return null;

  const joinDate = normalizeAnnualLeaveStartWorkingDate(startWorkingDate);

  const monthKeys = listCalendarDateKeysForYearMonth(yearMonth);
  if (!monthKeys.length) return null;

  const chunkMap = new Map();
  for (const dateKey of monthKeys) {
    const chunk = dayChunkMap.get(dateKey);
    if (chunk) chunkMap.set(dateKey, chunk);
  }

  const payrollRowId = resolvePayrollMonthRowIdFromAnnualLeaveEmpKey(empKey);
  if (!payrollRowId) return null;

  const employeeProfile = resolvePayrollMonthEmployeeProfileForSummary(
    chunkMap,
    monthKeys,
    payrollRowId,
    joinDate ? { ngayVaoLam: joinDate } : {},
  );
  const summary = buildMonthlyRuleSummary(
    chunkMap,
    monthKeys,
    payrollRowId,
    employeeProfile,
  );

  return pickPayrollMonthlyTimesheetTotalWorkColumns(summary?.total);
}

/**
 * Map `emp_{mnv}` → `{ "yyyy-mm": { workDays, standardWorkDays } }` từ lưới tháng giờ công.
 */
export function buildAnnualLeaveMonthWorkSummaryForEmpKey(
  attendanceRoot,
  year,
  yearData,
  empKey,
  { attendanceRootPath = "attendance" } = {},
) {
  if (!attendanceRoot || !yearData || !empKey) return null;

  const indexed = indexYearDataOnce(yearData);
  const row = indexed[empKey];
  if (!row?.raw) return null;

  const y = Number(year);
  if (!Number.isFinite(y)) return null;

  const startWorkingDate = normalizeAnnualLeaveStartWorkingDate(
    row.raw?.[ANNUAL_LEAVE_EMP.START_WORKING_DATE],
  );
  const range = resolveAnnualLeaveAccrualMonthRange(startWorkingDate, y);
  if (!range) return null;

  const accrualYearMonths = collectAccrualYearMonthsForYear({ [empKey]: row }, y);
  const dayChunkMap = buildDayChunkMapForYearMonths(
    attendanceRoot,
    attendanceRootPath,
    accrualYearMonths,
  );

  const newJoinerInYear =
    startWorkingDate && isStartWorkingDateInCalendarYear(startWorkingDate, y);
  const byMonth = {};

  for (
    let monthIndex = range.startMonth;
    monthIndex <= range.endMonth;
    monthIndex += 1
  ) {
    const yearMonth = `${y}-${String(monthIndex + 1).padStart(2, "0")}`;
    const needsSummary =
      annualLeaveMonthUsesPayrollHalfAccrualRule(y, monthIndex) ||
      (newJoinerInYear &&
        isStartWorkingDateInCalendarMonth(startWorkingDate, y, monthIndex));
    if (!needsSummary) continue;

    const summary = buildAnnualLeaveMonthWorkSummary(
      dayChunkMap,
      yearMonth,
      empKey,
      startWorkingDate,
    );
    if (summary) byMonth[yearMonth] = summary;
  }

  return Object.keys(byMonth).length ? byMonth : null;
}

/**
 * Map `emp_{mnv}` → `{ "yyyy-mm": { workDays, standardWorkDays } }` từ lưới tháng giờ công.
 */
export function buildAnnualLeaveMonthWorkSummaryByEmpKey(
  attendanceRoot,
  year,
  yearData,
  { attendanceRootPath = "attendance", scopeEmpKeySet = null } = {},
) {
  const map = {};
  if (!attendanceRoot || !yearData || typeof yearData !== "object") return map;

  const y = Number(year);
  if (!Number.isFinite(y)) return map;

  const indexed = indexYearDataOnce(yearData);
  const scopedIndexed = scopeEmpKeySet
    ? Object.fromEntries(
        Object.entries(indexed).filter(([empKey]) =>
          scopeEmpKeySet.has(empKey),
        ),
      )
    : indexed;

  for (const empKey of Object.keys(scopedIndexed)) {
    const summary = buildAnnualLeaveMonthWorkSummaryForEmpKey(
      attendanceRoot,
      year,
      yearData,
      empKey,
      { attendanceRootPath },
    );
    if (summary) map[empKey] = summary;
  }

  return map;
}
