// Đọc dữ liệu điểm danh cả tháng từ Firebase cho lưới giờ công.
// Tách khỏi `payrollMonthlyGridData.js` để worker tổng hợp tháng không kéo theo Firebase SDK.
import { db, ref, get } from "@/services/firebase";
import {
  buildPayrollMonthDayChunkFromRaw,
  buildErrorPayrollMonthDayChunk,
} from "@/domain/hr/buildPayrollDayFromRaw";
import {
  PAYROLL_MONTH_FETCH_BATCH_SIZE,
  PAYROLL_MONTH_FETCH_YIELD_MS,
  PAYROLL_MONTH_DAY_FETCH_BASE_DELAY_MS,
  PAYROLL_MONTH_DAY_FETCH_MAX_RETRY,
  USE_MONTHLY_AGGREGATE_NODE,
} from "@/features/payroll/timesheet/payrollMonthDataScale";
import { applyPayrollMonthCanonicalKeysToChunks } from "@/features/payroll/timesheet/payrollMonthlyGridData";

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function yieldToNextFrame(yieldMs = 0) {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function" && yieldMs <= 0) {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, yieldMs);
    }
  });
}

export async function fetchOneDayWithRetry(
  attendanceRootPath,
  dateKey,
  { signal } = {},
) {
  for (
    let attempt = 0;
    attempt <= PAYROLL_MONTH_DAY_FETCH_MAX_RETRY;
    attempt += 1
  ) {
    if (signal?.aborted) {
      return buildErrorPayrollMonthDayChunk(dateKey, new Error("aborted"));
    }
    try {
      const snap = await get(ref(db, `${attendanceRootPath}/${dateKey}`));
      return buildPayrollMonthDayChunkFromRaw(snap.val(), dateKey, {
        attendanceRootPath,
      });
    } catch (err) {
      if (attempt === PAYROLL_MONTH_DAY_FETCH_MAX_RETRY) {
        return buildErrorPayrollMonthDayChunk(dateKey, err);
      }
      await sleep(PAYROLL_MONTH_DAY_FETCH_BASE_DELAY_MS * 2 ** attempt);
    }
  }
  return buildErrorPayrollMonthDayChunk(dateKey, new Error("fetch failed"));
}

async function fetchPayrollMonthDayChunksFromAggregate(
  monthKey,
  attendanceRootPath,
) {
  const monthlyRoot =
    attendanceRootPath === "attendance" ? "attendanceMonthly" : null;
  if (!monthlyRoot) return null;
  const snap = await get(ref(db, `${monthlyRoot}/${monthKey}`));
  const raw = snap.val() || {};
  const dateKeys = Object.keys(raw).sort();
  if (!dateKeys.length) return null;
  const chunks = dateKeys.map((dateKey) =>
    buildPayrollMonthDayChunkFromRaw(raw[dateKey], dateKey, {
      attendanceRootPath,
    }),
  );
  applyPayrollMonthCanonicalKeysToChunks(chunks, { mutateFromIndex: 0 });
  return chunks;
}

/**
 * Tải dữ liệu `{attendanceRootPath}/{ngày}` cho cả tháng — batch + retry + abort.
 * @param {string} [hooks.attendanceRootPath="attendance"] — `attendance` hoặc `seasonalAttendance`
 */
export async function fetchPayrollMonthDayChunks(monthKeys, hooks = {}) {
  const attendanceRootPath = hooks.attendanceRootPath ?? "attendance";
  const signal = hooks.signal;

  if (USE_MONTHLY_AGGREGATE_NODE && monthKeys?.length && !signal?.aborted) {
    try {
      const monthKey = String(monthKeys[0]).slice(0, 7);
      const fast = await fetchPayrollMonthDayChunksFromAggregate(
        monthKey,
        attendanceRootPath,
      );
      if (fast?.length && !signal?.aborted && !hooks.isStale?.()) {
        return fast;
      }
    } catch {
      /* fallback per-day */
    }
  }

  const allChunks = [];
  const batchSize = hooks.batchSize ?? PAYROLL_MONTH_FETCH_BATCH_SIZE;
  const yieldMs = hooks.yieldMs ?? PAYROLL_MONTH_FETCH_YIELD_MS;

  for (let i = 0; i < monthKeys.length; i += batchSize) {
    if (signal?.aborted || hooks.isStale?.()) return null;
    const batchKeys = monthKeys.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batchKeys.map((dateKey) =>
        fetchOneDayWithRetry(attendanceRootPath, dateKey, { signal }),
      ),
    );
    if (signal?.aborted || hooks.isStale?.()) return null;
    const mutateFromIndex = allChunks.length;
    allChunks.push(...batchResults);
    applyPayrollMonthCanonicalKeysToChunks(allChunks, { mutateFromIndex });
    if (hooks.onAfterBatch) {
      hooks.onAfterBatch(i, monthKeys.length, [...allChunks]);
    }
    if (hooks.onFirstBatch && mutateFromIndex === 0 && batchResults.length) {
      hooks.onFirstBatch([...allChunks]);
    }
    if (i + batchSize < monthKeys.length) {
      await yieldToNextFrame(yieldMs);
    }
  }
  if (signal?.aborted || hooks.isStale?.()) return null;
  applyPayrollMonthCanonicalKeysToChunks(allChunks, { mutateFromIndex: 0 });
  return allChunks;
}
