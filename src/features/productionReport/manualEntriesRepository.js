import {
  db,
  off,
  onValue,
  orderByKey,
  query,
  ref,
  set,
  startAt,
  endAt,
  update,
} from "@/services/firebase";
import {
  bumpFirebaseGeneration,
  isFirebaseGenerationStale,
} from "@/hooks/firebaseGeneration";
import { normalizeManualStore } from "./core/lib/s90dManualEntries";
import {
  buildArchiveMonthPatch,
  applyArchiveMonthLocally,
} from "./manualEntriesArchive";
import { readDayUpdatedAt, stampDayUpdatedAt } from "./manualEntriesDayMerge";
import {
  clearProcessDraft,
  loadProcessDraft,
  saveProcessDraft,
} from "./manualEntriesDraft";
import {
  applyMonthSliceIfChanged,
  buildMonthMetaOnlyPatch,
  parseManualEntriesSnapshot,
  serializeManualEntriesForFirebase,
} from "./manualEntriesFirebase";
import {
  computeMonthChecksum,
  extractMonthSlice,
  listArchivableMonthKeys,
  monthKeyToDateRange,
  subscriptionMonthKeys,
} from "./manualEntriesMonthUtils";
import {
  dequeuePendingWrite,
  enqueuePendingWrite,
  loadPendingWrites,
  pendingWriteCount,
} from "./manualEntriesPendingQueue";
import { scheduleManualStorePersist } from "./manualEntriesStorage";
import { buildHomeSummaryMonth, homeSummaryRoot } from "./homeSummary";

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Chạy lúc trình duyệt rảnh (không làm chậm thao tác lưu); môi trường không có window thì bỏ. */
function runWhenIdle(task) {
  if (typeof window === "undefined") return;
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(() => task(), { timeout: 3000 });
  } else {
    window.setTimeout(task, 200);
  }
}

/** `{ "_meta/months/yyyy-MM/checksum": c }` → `{ "yyyy-MM": c }`. */
function monthChecksumsFromMetaPatch(metaPatch) {
  const out = {};
  for (const [path, value] of Object.entries(metaPatch ?? {})) {
    const m = /^_meta\/months\/([^/]+)\/checksum$/.exec(path);
    if (m) out[m[1]] = value;
  }
  return out;
}

function loadLocalStoreRaw(storageKey) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

/**
 * Data layer: Firebase + localStorage + pending queue + draft.
 * Presentation hook không gọi Firebase trực tiếp.
 */
export function createManualEntriesRepository({
  firebaseRoot,
  storageKey,
  manualEntryConfig,
}) {
  /** @type {Map<string, () => void>} */
  const monthUnsubs = new Map();
  let metaUnsub = null;
  let skipRemoteDepth = 0;
  let onlineListener = null;
  /** @type {((monthKey: string, slice: Record<string, unknown>) => void) | null} */
  let monthSliceListener = null;
  /** @type {Map<string, Record<string, unknown>>} */
  const deferredRemoteSlices = new Map();

  /** @type {Record<string, string>} */
  const monthChecksumCache = {};
  /** @type {Record<string, number>} */
  const dayRevisionCache = {};
  const subscribeGenerationRef = { current: 0 };
  const summaryRoot = homeSummaryRoot(firebaseRoot);

  /**
   * Ghi bản tóm tắt cho trang chủ (xem `homeSummary.js`) của các tháng vừa lưu, gắn đúng
   * checksum tháng vừa ghi vào `_meta`. Lỗi thì bỏ qua: trang chủ thấy checksum lệch sẽ tự
   * đọc dữ liệu đầy đủ.
   */
  function scheduleHomeSummaryWrite(store, monthChecksums) {
    const entries = Object.entries(monthChecksums ?? {});
    if (!entries.length) return;
    runWhenIdle(async () => {
      try {
        const patch = {};
        for (const [monthKey, checksum] of entries) {
          patch[monthKey] = buildHomeSummaryMonth({
            store,
            monthKey,
            manualEntryConfig,
            checksum,
          });
        }
        await update(ref(db, summaryRoot), patch);
      } catch (err) {
        console.warn(
          `[manualEntries] không ghi được tóm tắt trang chủ: ${summaryRoot}`,
          err,
        );
      }
    });
  }

  /**
   * Sau khi ghi đè cả gốc (`set`): `_meta` chỉ còn `updatedAt` → ghi lại checksum các tháng
   * (giống lần lưu thường) và tóm tắt trang chủ tương ứng.
   */
  async function refreshMetaAfterFullWrite(store) {
    const monthKeys = [
      ...new Set(
        Object.keys(store ?? {})
          .filter((key) => DATE_KEY_RE.test(key))
          .map((key) => key.slice(0, 7)),
      ),
    ];
    if (!monthKeys.length) return;
    const metaPatch = buildMonthMetaOnlyPatch(store, monthKeys);
    try {
      await update(ref(db, firebaseRoot), metaPatch);
    } catch (err) {
      console.warn(
        `[manualEntries] không ghi được _meta tháng: ${firebaseRoot}`,
        err,
      );
      return;
    }
    scheduleHomeSummaryWrite(store, monthChecksumsFromMetaPatch(metaPatch));
  }

  function loadLocalStore() {
    return normalizeManualStore(
      loadLocalStoreRaw(storageKey),
      manualEntryConfig,
    );
  }

  function persistLocal(store) {
    scheduleManualStorePersist(storageKey, store);
  }

  function rememberDayRevisions(store, dateKeys) {
    for (const dateKey of dateKeys) {
      dayRevisionCache[dateKey] = readDayUpdatedAt(store?.[dateKey]);
    }
  }

  function parseMonthSnapshot(raw, monthKey) {
    const entries = parseManualEntriesSnapshot(raw);
    return extractMonthSlice(entries, monthKey);
  }

  function emitMonthSlice(monthKey, slice) {
    if (skipRemoteDepth > 0) {
      deferredRemoteSlices.set(monthKey, slice);
      return;
    }
    monthSliceListener?.(monthKey, slice);
  }

  function flushDeferredRemoteSlices() {
    if (skipRemoteDepth > 0 || !monthSliceListener) return;
    const pending = [...deferredRemoteSlices.entries()];
    deferredRemoteSlices.clear();
    pending.forEach(([monthKey, slice]) => {
      monthSliceListener(monthKey, slice);
    });
  }

  function setSkipRemote(next) {
    if (next) {
      skipRemoteDepth += 1;
      return;
    }
    skipRemoteDepth = Math.max(0, skipRemoteDepth - 1);
    if (skipRemoteDepth === 0) flushDeferredRemoteSlices();
  }

  function subscribeMonth(monthKey, myGeneration) {
    const existing = monthUnsubs.get(monthKey);
    if (existing) existing();

    const { start, end } = monthKeyToDateRange(monthKey);
    const monthQuery = query(
      ref(db, firebaseRoot),
      orderByKey(),
      startAt(start),
      endAt(end),
    );

    const handleValue = (snapshot) => {
      if (isFirebaseGenerationStale(myGeneration, subscribeGenerationRef))
        return;
      const slice = parseMonthSnapshot(snapshot.val(), monthKey);
      monthChecksumCache[monthKey] = computeMonthChecksum(slice);
      emitMonthSlice(monthKey, slice);
    };

    onValue(monthQuery, handleValue, () => {
      if (isFirebaseGenerationStale(myGeneration, subscribeGenerationRef))
        return;
      emitMonthSlice(monthKey, {});
    });

    monthUnsubs.set(monthKey, () => off(monthQuery, "value", handleValue));
  }

  function subscribeMeta(myGeneration) {
    if (metaUnsub) metaUnsub();
    const metaRef = ref(db, `${firebaseRoot}/_meta`);
    const handleValue = (snapshot) => {
      if (skipRemoteDepth > 0) return;
      if (isFirebaseGenerationStale(myGeneration, subscribeGenerationRef))
        return;
      const months = snapshot.val()?.months ?? {};
      for (const [monthKey, payload] of Object.entries(months)) {
        if (payload?.checksum) {
          monthChecksumCache[monthKey] = payload.checksum;
        }
      }
    };
    // Meta chỉ phục vụ cache checksum — lỗi thì bỏ qua cache, vẫn ghi log để dễ tra.
    onValue(metaRef, handleValue, (err) => {
      console.warn(
        `[manualEntries] listener _meta bị huỷ: ${firebaseRoot}`,
        err,
      );
    });
    metaUnsub = () => off(metaRef, "value", handleValue);
  }

  function subscribeMonths(selectedMonthKey, onMonthSlice) {
    unsubscribeMonths();
    monthSliceListener = onMonthSlice;
    const myGeneration = bumpFirebaseGeneration(subscribeGenerationRef);
    subscribeMeta(myGeneration);

    // Mọi tháng (kể cả tháng liền kề) đều được nghe realtime — listener đã trả dữ liệu
    // ban đầu, không `get` thêm lần nữa (trước đây tải trùng 2 tháng liền kề).
    const months = subscriptionMonthKeys(selectedMonthKey);
    for (const monthKey of months) {
      subscribeMonth(monthKey, myGeneration);
    }
  }

  function unsubscribeMonths() {
    bumpFirebaseGeneration(subscribeGenerationRef);
    monthSliceListener = null;
    deferredRemoteSlices.clear();
    for (const unsub of monthUnsubs.values()) unsub();
    monthUnsubs.clear();
    if (metaUnsub) {
      metaUnsub();
      metaUnsub = null;
    }
  }

  function applyMonthToStore(store, monthKey, monthSlice) {
    const sliceKeys = Object.keys(monthSlice ?? {});
    if (!sliceKeys.length) {
      return {
        store,
        changed: false,
        checksum: computeMonthChecksum({}),
      };
    }

    const incomingChecksum = computeMonthChecksum(monthSlice);
    if (monthChecksumCache[monthKey] === incomingChecksum) {
      const localSlice = extractMonthSlice(store, monthKey);
      if (computeMonthChecksum(localSlice) === incomingChecksum) {
        return { store, changed: false, checksum: incomingChecksum };
      }
    }

    return applyMonthSliceIfChanged(store, monthKey, monthSlice);
  }

  async function bootstrapLocalToRemote(localStore) {
    setSkipRemote(true);
    try {
      await set(ref(db, firebaseRoot), {
        ...serializeManualEntriesForFirebase(localStore),
      });
      await refreshMetaAfterFullWrite(localStore);
    } finally {
      setSkipRemote(false);
    }
  }

  async function persistDays({
    store,
    touchedDateKeys,
    fullRemoteWrite = false,
  }) {
    setSkipRemote(true);
    try {
      if (fullRemoteWrite) {
        await set(ref(db, firebaseRoot), {
          ...serializeManualEntriesForFirebase(store),
        });
        rememberDayRevisions(store, touchedDateKeys);
        await refreshMetaAfterFullWrite(store);
        return;
      }

      /** @type {Record<string, unknown>} */
      const patch = {};
      for (const dateKey of touchedDateKeys) {
        const clientDay = store?.[dateKey];
        if (!clientDay) continue;
        patch[dateKey] = clientDay._updatedAt
          ? clientDay
          : stampDayUpdatedAt(clientDay);
      }

      if (!Object.keys(patch).length) return;

      const monthKeys = [
        ...new Set(touchedDateKeys.map((dateKey) => dateKey.slice(0, 7))),
      ];
      const metaPatch = buildMonthMetaOnlyPatch(store, monthKeys);
      Object.assign(patch, metaPatch);
      await update(ref(db, firebaseRoot), patch);

      rememberDayRevisions(store, touchedDateKeys);
      scheduleHomeSummaryWrite(store, monthChecksumsFromMetaPatch(metaPatch));
    } finally {
      setSkipRemote(false);
    }
  }

  async function persistStoreAttempt(options) {
    try {
      await persistDays(options);
      return true;
    } catch {
      enqueuePendingWrite(storageKey, {
        dateKeys: options.touchedDateKeys,
        days: Object.fromEntries(
          options.touchedDateKeys.map((dateKey) => [
            dateKey,
            options.store[dateKey],
          ]),
        ),
        process: options.process ?? "",
      });
      return false;
    }
  }

  async function flushPendingWrites(mergeIntoStore) {
    const queue = loadPendingWrites(storageKey);
    if (!queue.length) return { flushed: 0, failed: 0 };

    let flushed = 0;
    let failed = 0;

    for (const item of queue) {
      try {
        const store = mergeIntoStore(item.days);
        await persistDays({
          store,
          touchedDateKeys: item.dateKeys,
          process: item.process,
          localByDate: item.days,
          fullRemoteWrite: false,
        });
        dequeuePendingWrite(storageKey, item.id);
        flushed += 1;
      } catch {
        failed += 1;
      }
    }

    return { flushed, failed };
  }

  function bindOnlineFlush(flushFn) {
    if (onlineListener) {
      window.removeEventListener("online", onlineListener);
    }
    onlineListener = () => {
      flushFn();
    };
    window.addEventListener("online", onlineListener);
  }

  function dispose() {
    unsubscribeMonths();
    if (onlineListener) {
      window.removeEventListener("online", onlineListener);
      onlineListener = null;
    }
  }

  async function archiveMonth(store, monthKey) {
    const patch = buildArchiveMonthPatch(firebaseRoot, monthKey, store);
    setSkipRemote(true);
    try {
      await update(ref(db), patch);
    } finally {
      setSkipRemote(false);
    }
    return applyArchiveMonthLocally(store, monthKey);
  }

  async function lazyArchiveOldMonths(store, referenceDate = new Date()) {
    const monthKeys = listArchivableMonthKeys(store, referenceDate);
    let nextStore = store;
    for (const monthKey of monthKeys) {
      const slice = extractMonthSlice(nextStore, monthKey);
      if (!Object.keys(slice).length) continue;
      nextStore = await archiveMonth(nextStore, monthKey);
    }
    return nextStore;
  }

  return {
    loadLocalStore,
    persistLocal,
    subscribeMonths,
    unsubscribeMonths,
    applyMonthToStore,
    bootstrapLocalToRemote,
    persistStoreAttempt,
    flushPendingWrites,
    bindOnlineFlush,
    pendingWriteCount: () => pendingWriteCount(storageKey),
    rememberDayRevisions,
    loadProcessDraft: (process, monthKey) =>
      loadProcessDraft(storageKey, process, monthKey),
    saveProcessDraft: (process, monthKey, draft) =>
      saveProcessDraft(storageKey, process, monthKey, draft),
    clearProcessDraft: (process, monthKey) =>
      clearProcessDraft(storageKey, process, monthKey),
    lazyArchiveOldMonths,
    dispose,
  };
}
