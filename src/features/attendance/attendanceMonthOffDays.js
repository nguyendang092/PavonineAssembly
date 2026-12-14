import { db, ref, get } from "@/services/firebase";

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** @param {string} anchorYyyyMmDd */
function dateKeysInMonth(anchorYyyyMmDd) {
  if (!anchorYyyyMmDd || !DATE_KEY.test(anchorYyyyMmDd)) return [];
  const [y, m] = anchorYyyyMmDd.split("-").map(Number);
  if (!y || !m) return [];
  const days = new Date(y, m, 0).getDate();
  const ms = String(m).padStart(2, "0");
  const out = [];
  for (let d = 1; d <= days; d++) {
    const ds = String(d).padStart(2, "0");
    out.push(`${y}-${ms}-${ds}`);
  }
  return out;
}

/**
 * Đọc ngày off / lễ / nghỉ bù trong tháng (`_meta.isOffDay` / `isHolidayDay` / `isCompensatoryDay`).
 * @param {string} anchorYyyyMmDd
 * @param {string} [attendanceRootPath="attendance"] — cùng nguồn với `AttendanceList` (chính thức / thời vụ)
 * @returns {Promise<{ off: string[], holiday: string[], compensatory: string[] }>}
 */
export async function fetchOffAndHolidayDateKeysInMonth(
  anchorYyyyMmDd,
  attendanceRootPath = "attendance",
) {
  const keys = dateKeysInMonth(anchorYyyyMmDd);
  if (keys.length === 0)
    return { off: [], holiday: [], compensatory: [] };
  const snaps = await Promise.all(
    keys.map((d) => get(ref(db, `${attendanceRootPath}/${d}/_meta`))),
  );
  const off = [];
  const holiday = [];
  const compensatory = [];
  for (let i = 0; i < keys.length; i++) {
    const meta = snaps[i].val();
    if (!meta || typeof meta !== "object") continue;
    if (meta.isHolidayDay) holiday.push(keys[i]);
    else if (meta.isCompensatoryDay) compensatory.push(keys[i]);
    else if (meta.isOffDay) off.push(keys[i]);
  }
  return {
    off: off.sort(),
    holiday: holiday.sort(),
    compensatory: compensatory.sort(),
  };
}

