import { inferRoleFromMapping } from "@/config/authRoles";

/**
 * Chỉ mục vai trò cho Firebase Security Rules: `userRoleIndex/{emailKey} = { role }`.
 *
 * Rules không tìm được theo email trong `userDepartments` (khoá là id `Date.now()`), nên cần
 * bản sao khoá theo email. Bản sao này được trang Phân quyền User (Admin) giữ khớp với
 * `userDepartments` — xem `useUserRoleIndexSync`. Luật đọc nó ở `firebase/database.rules.json`.
 */
export const USER_ROLE_INDEX_ROOT = "userRoleIndex";

/** Ký tự RTDB cấm trong khoá (ngoài `.` đã được đổi). */
const FORBIDDEN_KEY_CHARS = /[#$[\]/]/;

/**
 * Khoá email — PHẢI khớp biểu thức trong rules: `auth.token.email.toLowerCase().replace('.', ',')`
 * (RTDB `replace` thay mọi lần xuất hiện).
 * @param {unknown} email
 * @returns {string | null} null khi email rỗng hoặc chứa ký tự không làm khoá được
 */
export function userRoleIndexKey(email) {
  const norm = String(email ?? "").trim().toLowerCase();
  if (!norm || FORBIDDEN_KEY_CHARS.test(norm)) return null;
  return norm.replaceAll(".", ",");
}

/**
 * Dựng chỉ mục mong muốn từ snapshot `userDepartments`.
 * Trùng email: lấy mapping gặp trước (cùng thứ tự `findUserDepartmentMapping` trong app).
 * @param {Record<string, any> | null | undefined} userDepartmentsData
 * @returns {Record<string, { role: string }>}
 */
export function buildUserRoleIndex(userDepartmentsData) {
  /** @type {Record<string, { role: string }>} */
  const index = {};
  if (!userDepartmentsData || typeof userDepartmentsData !== "object") return index;
  for (const mapping of Object.values(userDepartmentsData)) {
    if (!mapping || typeof mapping !== "object") continue;
    const key = userRoleIndexKey(mapping.email);
    if (!key || index[key]) continue;
    index[key] = { role: inferRoleFromMapping(mapping) };
  }
  return index;
}

/**
 * Các ghi cần thiết (multi-path `update`) để chỉ mục hiện có khớp chỉ mục mong muốn.
 * Rỗng khi đã khớp.
 * @param {Record<string, any> | null | undefined} current
 * @param {Record<string, { role: string }>} expected
 * @returns {Record<string, { role: string } | null>}
 */
export function diffUserRoleIndex(current, expected) {
  const cur = current && typeof current === "object" ? current : {};
  /** @type {Record<string, { role: string } | null>} */
  const updates = {};
  for (const [key, value] of Object.entries(expected)) {
    if (cur[key]?.role !== value.role) {
      updates[`${USER_ROLE_INDEX_ROOT}/${key}`] = value;
    }
  }
  for (const key of Object.keys(cur)) {
    if (!expected[key]) updates[`${USER_ROLE_INDEX_ROOT}/${key}`] = null;
  }
  return updates;
}
