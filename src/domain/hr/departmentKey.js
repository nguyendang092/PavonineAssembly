/**
 * Khóa so khớp tên bộ phận: bỏ khoảng trắng thừa, gộp khoảng trắng, chữ thường
 * ("  Assy  Flip " → "assy flip"). Dùng chung cho bộ lọc bộ phận ở điểm danh và giờ công.
 */
export function normalizeDepartmentKey(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}
