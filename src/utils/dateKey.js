/**
 * Chuỗi YYYY-MM-DD từ <input type="date"> — không dùng new Date("YYYY-MM-DD") (parse UTC → lệch ngày theo múi giờ).
 */

/** Khóa ngày dạng yyyy-MM-dd (chỉ kiểm hình thức). */
export const ISO_DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseLocalDateKey(dateStr) {
  const m = String(dateStr ?? "")
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (![y, mo, d].every((n) => Number.isFinite(n))) return null;
  const date = new Date(y, mo - 1, d);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

/** Ngày theo lịch máy (local) của một `Date`, YYYY-MM-DD — thay cho `toISOString().slice(0, 10)` (UTC, lệch ngày từ 0h–7h giờ VN). */
export function formatDateKeyLocal(date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/** Hôm nay theo lịch máy (local), YYYY-MM-DD — dùng cho chuyên cần / báo cáo theo ngày hiện tại. */
export function getTodayDateKeyLocal() {
  return formatDateKeyLocal(new Date());
}

/** Milliseconds until next local midnight — dùng lên lịch refresh sau 00:00. */
export function msUntilNextLocalMidnight(now = new Date()) {
  const next = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0,
  );
  return Math.max(50, next.getTime() - now.getTime());
}

/** Trừ N ngày theo lịch local (đúng “hôm qua” so với selectedDate). */
export function getDateKeyBySubtractDays(dateStr, daysBack = 1) {
  const date = parseLocalDateKey(dateStr);
  if (!date) {
    const fallback = new Date(dateStr);
    if (Number.isNaN(fallback.getTime())) {
      return String(dateStr).slice(0, 10);
    }
    fallback.setDate(fallback.getDate() - daysBack);
    return formatDateKeyLocal(fallback);
  }
  date.setDate(date.getDate() - daysBack);
  return formatDateKeyLocal(date);
}

/** Cộng N ngày theo lịch local (dùng mặc định khoảng nghỉ dài). */
export function getDateKeyByAddDays(dateStr, daysForward = 1) {
  const date = parseLocalDateKey(dateStr);
  if (!date) {
    const fallback = new Date(dateStr);
    if (Number.isNaN(fallback.getTime())) {
      return String(dateStr).slice(0, 10);
    }
    fallback.setDate(fallback.getDate() + daysForward);
    return formatDateKeyLocal(fallback);
  }
  date.setDate(date.getDate() + daysForward);
  return formatDateKeyLocal(date);
}

/** Ngày đầu tháng (YYYY-MM-DD) theo một date key. */
export function getFirstDayOfMonthKey(dateKey) {
  const d = parseLocalDateKey(dateKey);
  if (!d) {
    const m = String(dateKey).match(/^(\d{4}-\d{2})/);
    return m ? `${m[1]}-01` : String(dateKey).slice(0, 10);
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

/** Ngày cuối tháng (YYYY-MM-DD) theo một date key — cùng quy tắc local với `getFirstDayOfMonthKey`. */
export function getLastDayOfMonthKey(dateKey) {
  const d = parseLocalDateKey(dateKey);
  if (!d) {
    const m = String(dateKey).match(/^(\d{4})-(\d{2})/);
    if (!m) return String(dateKey ?? "").slice(0, 10);
    const y = Number(m[1]);
    const mo = Number(m[2]);
    if (!Number.isFinite(y) || !Number.isFinite(mo)) {
      return String(dateKey).slice(0, 10);
    }
    const last = new Date(y, mo, 0);
    return formatDateKeyLocal(last);
  }
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return formatDateKeyLocal(last);
}

/** YYYY-MM từ một date key (luôn tháng chứa ngày đó). */
export function getYearMonthFromDateKey(dateKey) {
  return getFirstDayOfMonthKey(dateKey).slice(0, 7);
}

/** Dịch sang tháng kế / trước — trả về ngày 01 tháng đích (YYYY-MM-DD). */
export function shiftMonthKey(dateKey, deltaMonths = 0) {
  const d = parseLocalDateKey(getFirstDayOfMonthKey(dateKey));
  if (!d) return getFirstDayOfMonthKey(dateKey);
  const next = new Date(d.getFullYear(), d.getMonth() + deltaMonths, 1);
  return formatDateKeyLocal(next);
}

/**
 * Liệt kê mọi YYYY-MM-DD từ fromKey đến toKey (bao gồm hai đầu), theo lịch local.
 * Trả về [] nếu sai định dạng hoặc from > to.
 */
export function enumerateDateKeysInclusive(fromKey, toKey) {
  const from = parseLocalDateKey(fromKey);
  const to = parseLocalDateKey(toKey);
  if (!from || !to) return [];
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  if (start.getTime() > end.getTime()) return [];
  const out = [];
  const cur = new Date(start);
  while (cur.getTime() <= end.getTime()) {
    out.push(formatDateKeyLocal(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

/** Thứ trong tuần của khóa `yyyy-mm-dd` theo lịch máy (local). */
export function isMondayDateKey(dateKey) {
  const pd = parseLocalDateKey(String(dateKey ?? ""));
  return Boolean(pd && pd.getDay() === 1);
}

export function isSundayDateKey(dateKey) {
  const pd = parseLocalDateKey(String(dateKey ?? ""));
  return Boolean(pd && pd.getDay() === 0);
}

export function isSaturdayDateKey(dateKey) {
  const pd = parseLocalDateKey(String(dateKey ?? ""));
  return Boolean(pd && pd.getDay() === 6);
}
