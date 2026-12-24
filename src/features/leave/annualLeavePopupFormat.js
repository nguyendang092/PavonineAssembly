import { ANNUAL_LEAVE_MANAGER_MIN_YEAR } from "./annualLeaveFields";

/** Định dạng dùng chung cho các popup phép năm (trước đây mỗi popup chép một bản). */

/** `yyyy-mm-dd` → `dd/mm/yyyy`; giá trị khác giữ nguyên. */
export function formatDateKeyVi(dateKey) {
  if (!dateKey || typeof dateKey !== "string") return dateKey;
  const [y, m, d] = dateKey.split("-");
  if (!y || !m || !d) return dateKey;
  return `${d}/${m}/${y}`;
}

/** `yyyy-mm` → `mm/yyyy`; giá trị khác giữ nguyên. */
export function formatYearMonthLabel(yearMonth) {
  if (!yearMonth || !/^\d{4}-\d{2}$/.test(yearMonth)) return yearMonth;
  return `${yearMonth.slice(5, 7)}/${yearMonth.slice(0, 4)}`;
}

/** Năm cho ô chọn năm: từ max(baseYear, năm nay) lùi về năm nhỏ nhất của trang phép năm. */
export function buildYearOptions(baseYear) {
  const max = Math.max(
    Number(baseYear) || ANNUAL_LEAVE_MANAGER_MIN_YEAR,
    new Date().getFullYear(),
  );
  const years = [];
  for (let y = max; y >= ANNUAL_LEAVE_MANAGER_MIN_YEAR; y -= 1) {
    years.push(y);
  }
  return years;
}
