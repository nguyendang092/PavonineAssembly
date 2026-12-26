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
 * Khoá bộ phận — PHẢI khớp biểu thức trong rules:
 * `boPhan.toLowerCase().replace('.', ',')` (firebase/databaseRules.mjs).
 * App so bộ phận không phân biệt hoa thường, bỏ khoảng trắng hai đầu (`canEditAttendanceForEmployee`).
 * @param {unknown} dept
 * @returns {string | null} null khi rỗng hoặc chứa ký tự không làm khoá được
 */
export function userRoleIndexDeptKey(dept) {
  const norm = String(dept ?? "").trim().toLowerCase();
  if (!norm || FORBIDDEN_KEY_CHARS.test(norm)) return null;
  return norm.replaceAll(".", ",");
}

/** Danh sách bộ phận của mapping — cùng cách đọc với app (`departments` hoặc `department` cũ). */
function mappingDepartments(mapping) {
  const raw = mapping.departments || (mapping.department ? [mapping.department] : []);
  return Array.isArray(raw) ? raw : [];
}

/**
 * Dựng chỉ mục mong muốn từ snapshot `userDepartments`.
 * Manager kèm `departments: { [khoá bộ phận]: true }` để rules chỉ cho sửa nhân viên bộ phận mình.
 * Trùng email: lấy mapping gặp trước (cùng thứ tự `findUserDepartmentMapping` trong app).
 * @param {Record<string, any> | null | undefined} userDepartmentsData
 * @returns {Record<string, { role: string, departments?: Record<string, true> }>}
 */
export function buildUserRoleIndex(userDepartmentsData) {
  /** @type {Record<string, { role: string, departments?: Record<string, true> }>} */
  const index = {};
  if (!userDepartmentsData || typeof userDepartmentsData !== "object") return index;
  for (const mapping of Object.values(userDepartmentsData)) {
    if (!mapping || typeof mapping !== "object") continue;
    const key = userRoleIndexKey(mapping.email);
    if (!key || index[key]) continue;
    const role = inferRoleFromMapping(mapping);
    /** @type {{ role: string, departments?: Record<string, true> }} */
    const entry = { role };
    if (role === "manager") {
      /** @type {Record<string, true>} */
      const departments = {};
      for (const dept of mappingDepartments(mapping)) {
        const deptKey = userRoleIndexDeptKey(dept);
        if (deptKey) departments[deptKey] = true;
      }
      if (Object.keys(departments).length) entry.departments = departments;
    }
    index[key] = entry;
  }
  return index;
}

/** So hai bản ghi chỉ mục: cùng vai trò và cùng tập bộ phận. */
function sameIndexEntry(a, b) {
  if (a?.role !== b?.role) return false;
  const da = Object.keys(a?.departments ?? {}).sort();
  const db = Object.keys(b?.departments ?? {}).sort();
  return da.length === db.length && da.every((k, i) => k === db[i]);
}

/**
 * Các ghi cần thiết (multi-path `update`) để chỉ mục hiện có khớp chỉ mục mong muốn.
 * Rỗng khi đã khớp.
 * @param {Record<string, any> | null | undefined} current
 * @param {Record<string, { role: string, departments?: Record<string, true> }>} expected
 * @returns {Record<string, { role: string, departments?: Record<string, true> } | null>}
 */
export function diffUserRoleIndex(current, expected) {
  const cur = current && typeof current === "object" ? current : {};
  /** @type {Record<string, { role: string, departments?: Record<string, true> } | null>} */
  const updates = {};
  for (const [key, value] of Object.entries(expected)) {
    if (!sameIndexEntry(cur[key], value)) {
      updates[`${USER_ROLE_INDEX_ROOT}/${key}`] = value;
    }
  }
  for (const key of Object.keys(cur)) {
    if (!expected[key]) updates[`${USER_ROLE_INDEX_ROOT}/${key}`] = null;
  }
  return updates;
}
