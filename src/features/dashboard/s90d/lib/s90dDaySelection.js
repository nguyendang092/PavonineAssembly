/**
 * Chọn nhiều ngày cho tab "Theo ngày" (và xuất Excel theo đúng các ngày đã chọn).
 *
 * Quy ước trạng thái chọn (`selection`):
 *   - `null`      → "Tất cả ngày có số liệu" (tự theo dữ liệu: nhập thêm ngày mới thì tự có mặt)
 *   - `string[]`  → danh sách dateKey (yyyy-MM-dd) người dùng chọn tường minh; `[]` = chưa chọn ngày nào
 *
 * Chỉ ngày CÓ số liệu mới chọn được (`validKeys`), nên mọi hàm đều lọc theo validKeys.
 */
import { formatShortDateLabel } from "./s90dDisplayUtils";

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function toUtcDayNumber(dateKey) {
  const match = String(dateKey ?? "").match(DATE_KEY_RE);
  if (!match) return null;
  return Math.round(Date.UTC(+match[1], +match[2] - 1, +match[3]) / DAY_MS);
}

export function sortDateKeys(keys = []) {
  return [...keys].sort((a, b) => String(a).localeCompare(String(b)));
}

/** Bỏ trùng, bỏ ngày không hợp lệ (không có số liệu), sắp tăng dần. */
export function normalizeDateSelection(keys = [], validKeys = []) {
  const allowed = new Set(validKeys);
  return sortDateKeys([...new Set(keys)].filter((key) => allowed.has(key)));
}

/** `null` → tất cả ngày có số liệu; mảng → lọc theo validKeys. */
export function resolveEffectiveSelection(selection, validKeys = []) {
  if (selection == null) return sortDateKeys(validKeys);
  return normalizeDateSelection(selection, validKeys);
}

/** Có đang chọn đủ mọi ngày có số liệu không (dùng để đặt nhãn "Lũy kế tháng"). */
export function isFullSelection(effectiveKeys = [], validKeys = []) {
  return (
    validKeys.length > 0 && effectiveKeys.length === validKeys.length
  );
}

export function toggleDateKey(effectiveKeys = [], dateKey, validKeys = []) {
  const next = effectiveKeys.includes(dateKey)
    ? effectiveKeys.filter((key) => key !== dateKey)
    : [...effectiveKeys, dateKey];
  return normalizeDateSelection(next, validKeys);
}

/** Khoảng [from..to] (không phân biệt thứ tự), chỉ gồm ngày có số liệu. */
export function selectDateRange(fromKey, toKey, validKeys = []) {
  const sorted = sortDateKeys(validKeys);
  const [lo, hi] =
    String(fromKey) <= String(toKey) ? [fromKey, toKey] : [toKey, fromKey];
  return sorted.filter((key) => key >= lo && key <= hi);
}

/** Thêm khoảng vào lựa chọn hiện tại (Shift+click). */
export function addDateRange(effectiveKeys, fromKey, toKey, validKeys = []) {
  return normalizeDateSelection(
    [...effectiveKeys, ...selectDateRange(fromKey, toKey, validKeys)],
    validKeys,
  );
}

/** N ngày có số liệu gần nhất. */
export function pickLastNDateKeys(validKeys = [], count = 3) {
  const sorted = sortDateKeys(validKeys);
  return sorted.slice(Math.max(0, sorted.length - Math.max(0, count)));
}

/**
 * Lưới lịch của một tháng, tuần bắt đầu từ Thứ Hai.
 * @returns {Array<Array<{dateKey: string, day: number} | null>>}
 */
export function buildMonthCalendarWeeks(monthKey) {
  const match = String(monthKey ?? "").match(/^(\d{4})-(\d{2})/);
  if (!match) return [];
  const year = +match[1];
  const month = +match[2] - 1;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay(); // 0 = CN
  const leading = (firstWeekday + 6) % 7; // Thứ Hai = 0

  const cells = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => ({
      day: i + 1,
      dateKey: `${match[1]}-${match[2]}-${String(i + 1).padStart(2, "0")}`,
    })),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Gom các ngày liên tiếp theo lịch: [01,02,03,05] → [{01..03},{05..05}]. */
export function groupConsecutiveDateKeys(keys = []) {
  const sorted = sortDateKeys(keys);
  const groups = [];
  sorted.forEach((key) => {
    const last = groups[groups.length - 1];
    const lastNum = last ? toUtcDayNumber(last.to) : null;
    const num = toUtcDayNumber(key);
    if (last && lastNum != null && num != null && num - lastNum === 1) {
      last.to = key;
      last.count += 1;
    } else {
      groups.push({ from: key, to: key, count: 1 });
    }
  });
  return groups;
}

/** "12/01 – 12/03, 12/05" (định dạng MM/DD như bảng trên web). */
export function formatDateSelectionLabel(keys = []) {
  return groupConsecutiveDateKeys(keys)
    .map(({ from, to, count }) => {
      if (count === 1) return formatShortDateLabel(from);
      if (count === 2) {
        return `${formatShortDateLabel(from)}, ${formatShortDateLabel(to)}`;
      }
      return `${formatShortDateLabel(from)} – ${formatShortDateLabel(to)}`;
    })
    .join(", ");
}

/** Hậu tố tên file: 1 ngày / 1 khoảng liên tiếp / nhiều đoạn rời. */
export function buildDaysFileSuffix(keys = []) {
  const sorted = sortDateKeys(keys);
  if (!sorted.length) return "";
  if (sorted.length === 1) return sorted[0];
  const groups = groupConsecutiveDateKeys(sorted);
  if (groups.length === 1) return `${sorted[0]}_${sorted[sorted.length - 1]}`;
  return `${sorted[0].slice(0, 7)}_${sorted.length}_ngay`;
}

/** Cộng/trừ ngày trên dateKey (UTC). */
export function shiftDateKey(dateKey, deltaDays) {
  const num = toUtcDayNumber(dateKey);
  if (num == null) return "";
  const date = new Date((num + deltaDays) * DAY_MS);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Điều hướng bàn phím trên lịch: đi từng bước `delta` ngày (±1 trái/phải, ±7 lên/xuống)
 * cho tới ngày CÓ số liệu đầu tiên, không ra khỏi tháng đang xem. Không có → giữ nguyên.
 */
export function findNextValidDateKey(fromKey, delta, validKeys = []) {
  const valid = new Set(validKeys);
  const month = String(fromKey).slice(0, 7);
  let key = fromKey;
  for (let step = 0; step < 40; step += 1) {
    key = shiftDateKey(key, delta);
    if (!key || key.slice(0, 7) !== month) return fromKey;
    if (valid.has(key)) return key;
  }
  return fromKey;
}

/** Gỡ một đoạn [from..to] khỏi lựa chọn (bấm ✕ trên chip). */
export function removeDateRange(effectiveKeys = [], fromKey, toKey) {
  return effectiveKeys.filter((key) => key < fromKey || key > toKey);
}
