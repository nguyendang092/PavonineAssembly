/*
 * Hàng đợi debounce ghi phép năm. Hàm ghi được truyền vào (không import ngược
 * annualLeaveAttendanceSync) để tránh vòng phụ thuộc giữa hai module.
 */

/** @type {Map<string, { db: unknown, persist: (db: unknown, params: object) => Promise<unknown>, [key: string]: unknown }>} */
const pendingByKey = new Map();
let flushTimer = null;
let flushChain = Promise.resolve();

const FLUSH_DELAY_MS = 450;

function queueKey({ year, empKey }) {
  return `${year}:${empKey}`;
}

function scheduleFlush() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flushChain = flushChain.then(() => flushPendingAnnualLeavePersists());
  }, FLUSH_DELAY_MS);
}

async function flushPendingAnnualLeavePersists() {
  if (pendingByKey.size === 0) return;

  const batch = [...pendingByKey.values()];
  pendingByKey.clear();

  for (const { persist, ...params } of batch) {
    try {
      await persist(params.db, params);
    } catch (error) {
      console.error("annualLeavePersistQueue flush failed", error);
    }
  }
}

/**
 * Debounce ghi phép năm 1 NV — gom sửa điểm danh liên tiếp.
 * @param {unknown} db
 * @param {{ year: number | string, empKey: string, [key: string]: unknown }} params
 * @param {(db: unknown, params: object) => Promise<unknown>} persist hàm ghi thật (chạy khi flush)
 */
export function queueSingleEmployeeAnnualLeavePersist(db, params, persist) {
  const key = queueKey(params);
  pendingByKey.set(key, { db, ...params, persist });
  scheduleFlush();
  return flushChain;
}
