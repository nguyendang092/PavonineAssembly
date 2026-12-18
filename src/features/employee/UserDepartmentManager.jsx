import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useUserIdentity, useUserPermissions } from "@/contexts/UserContext";
import {
  canManageUserDepartmentMappings,
  inferRoleFromMapping,
  normalizeRole,
  ROLES,
} from "@/config/authRoles";
import {
  db,
  ref,
  set,
  remove,
  get,
  query,
  orderByKey,
  startAt,
} from "@/services/firebase";
import { useFirebaseValue } from "@/hooks/useFirebaseValue";
import { getDateKeyBySubtractDays, getTodayDateKeyLocal } from "@/utils/dateKey";
import { LuEye, LuInfo, LuPencil, LuPlus, LuSave, LuTrash2 } from "react-icons/lu";
import AlertMessage from "@/components/ui/AlertMessage";
import { useUserRoleIndexSync } from "./useUserRoleIndexSync";

/**
 * Số ngày điểm danh gần nhất dùng để gom danh sách bộ phận. Mọi bộ phận đang hoạt động đều có
 * người điểm danh hằng ngày nên một tháng là đủ (trước đây 90 ngày — tải rất nặng).
 */
const DEPARTMENT_LOOKBACK_DAYS = 31;

/**
 * Đọc một lần các ngày điểm danh gần đây (không nghe realtime toàn bộ `attendance`
 * — node đó chứa mọi ngày từ trước tới nay và rất nặng).
 */
async function loadRecentDepartments() {
  const snapshot = await get(
    query(
      ref(db, "attendance"),
      orderByKey(),
      startAt(
        getDateKeyBySubtractDays(getTodayDateKeyLocal(), DEPARTMENT_LOOKBACK_DAYS),
      ),
    ),
  );
  const depts = new Set();
  const root = snapshot.val();
  if (root && typeof root === "object") {
    Object.values(root).forEach((dateData) => {
      if (dateData && typeof dateData === "object") {
        Object.values(dateData).forEach((emp) => {
          if (emp && typeof emp === "object" && emp.boPhan) {
            depts.add(emp.boPhan);
          }
        });
      }
    });
  }
  return Array.from(depts).sort();
}

function UserDepartmentManager() {
  const { t } = useTranslation();
  const { user } = useUserIdentity();
  const { userRole } = useUserPermissions();
  const [form, setForm] = useState({
    email: "",
    role: ROLES.MANAGER,
    departments: [], // Thay từ department thành departments (array)
    description: "",
  });
  const [editing, setEditing] = useState(null);
  const [alert, setAlert] = useState({ show: false, type: "", message: "" });

  const [availableDepartments, setAvailableDepartments] = useState([]);

  const {
    data: userDeptsRaw,
    loading: userDeptsLoading,
    error: userDeptsError,
  } = useFirebaseValue("userDepartments");
  const mappings = useMemo(() => {
    if (!userDeptsRaw || typeof userDeptsRaw !== "object") return [];
    return Object.entries(userDeptsRaw).map(([id, dept]) => ({
      id,
      ...dept,
    }));
  }, [userDeptsRaw]);

  /** Bộ phận gần đây + bộ phận đã gán trong mapping (sửa mapping cũ không mất lựa chọn). */
  const departmentOptions = useMemo(() => {
    const all = new Set(availableDepartments);
    for (const m of mappings) {
      for (const d of m.departments ?? (m.department ? [m.department] : [])) {
        if (d) all.add(d);
      }
    }
    return Array.from(all).sort((a, b) => a.localeCompare(b));
  }, [availableDepartments, mappings]);

  const canManageMappings = canManageUserDepartmentMappings(user, userRole);

  // Security Rules phân quyền ghi theo `userRoleIndex` — Admin giữ nó khớp với bảng mapping.
  useUserRoleIndexSync({
    enabled: canManageMappings,
    userDepartmentsData: userDeptsRaw,
    userDepartmentsLoading: userDeptsLoading,
    userDepartmentsError: userDeptsError,
  });

  // Danh sách bộ phận chỉ phục vụ form thêm/sửa — người chỉ xem không cần tải.
  useEffect(() => {
    if (!canManageMappings) return undefined;
    let cancelled = false;
    loadRecentDepartments()
      .then((depts) => {
        if (!cancelled) setAvailableDepartments(depts);
      })
      .catch((err) => console.error("Load departments error:", err));
    return () => {
      cancelled = true;
    };
  }, [canManageMappings]);
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!canManageMappings) {
      setAlert({
        show: true,
        type: "error",
        message: t("userDeptManager.adminOnlyAction"),
      });
      return;
    }

    const role = normalizeRole(form.role) || ROLES.MANAGER;
    if (!form.email?.trim()) {
      setAlert({
        show: true,
        type: "error",
        message: t("userDeptManager.requireEmail"),
      });
      return;
    }
    if (role === ROLES.MANAGER && form.departments.length === 0) {
      setAlert({
        show: true,
        type: "error",
        message: t("userDeptManager.minOneDeptManager"),
      });
      return;
    }

    try {
      const id = editing || Date.now().toString();
      const userDeptRef = ref(db, `userDepartments/${id}`);
      await set(userDeptRef, {
        email: form.email.trim(),
        role,
        departments: form.departments,
        description: form.description || "",
        updatedAt: new Date().toISOString(),
        updatedBy: user.email,
      });

      setAlert({
        show: true,
        type: "success",
        message: editing ? "Đã cập nhật mapping" : "Đã thêm mapping",
      });

      setForm({
        email: "",
        role: ROLES.MANAGER,
        departments: [],
        description: "",
      });
      setEditing(null);
    } catch (err) {
      console.error("Save error:", err);
      setAlert({
        show: true,
        type: "error",
        message: "Không lưu được mapping. Kiểm tra kết nối rồi thử lại.",
      });
    }
  };

  const handleEdit = (dept) => {
    const depts =
      dept.departments || (dept.department ? [dept.department] : []);
    setForm({
      email: dept.email,
      role: inferRoleFromMapping({ ...dept, departments: depts }),
      departments: depts,
      description: dept.description || "",
    });
    setEditing(dept.id);
  };

  const handleDelete = async (id) => {
    if (!canManageMappings) {
      setAlert({
        show: true,
        type: "error",
        message: "Chỉ admin mới có quyền thực hiện thao tác này",
      });
      return;
    }

    if (!window.confirm("Bạn có chắc muốn xóa mapping này?")) return;

    try {
      await remove(ref(db, `userDepartments/${id}`));
      setAlert({
        show: true,
        type: "success",
        message: "Đã xóa mapping",
      });
    } catch (err) {
      console.error("Delete error:", err);
      setAlert({
        show: true,
        type: "error",
        message: "Không xóa được mapping. Thử lại sau.",
      });
    }
  };

  const handleCancel = () => {
    setForm({
      email: "",
      role: ROLES.MANAGER,
      departments: [],
      description: "",
    });
    setEditing(null);
  };

  const toggleDepartment = (dept) => {
    setForm((prev) => {
      const depts = prev.departments || [];
      if (depts.includes(dept)) {
        return { ...prev, departments: depts.filter((d) => d !== dept) };
      } else {
        return { ...prev, departments: [...depts, dept] };
      }
    });
  };

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-slate-950">
        <div className="rounded-lg bg-white p-8 text-center shadow-lg dark:bg-slate-900 dark:ring-1 dark:ring-slate-700">
          <p className="text-gray-600 dark:text-slate-300">
            {t("userDeptManager.pleaseLogin")}
          </p>
        </div>
      </div>
    );
  }

  const inputCls =
    "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100";
  const labelCls =
    "mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300";
  const thCls =
    "whitespace-nowrap px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400";

  return (
    <div className="min-h-full px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <AlertMessage
          alert={alert}
          onClose={() => setAlert((a) => ({ ...a, show: false }))}
        />

        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {t("userDeptManager.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("userDeptManager.description")}
          </p>
        </header>

        {!canManageMappings && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
          >
            <LuEye className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>{t("userDeptManager.viewOnlyBanner")}</p>
          </div>
        )}

        {/* Form — chỉ admin */}
        {canManageMappings && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
                <div>
                  <label htmlFor="udm-email" className={labelCls}>
                    {t("userDeptManager.emailLabel")}
                  </label>
                  <input
                    id="udm-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="pavo_press@gmail.com"
                    className={inputCls}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="udm-role" className={labelCls}>
                    {t("userDeptManager.roleLabel")}
                  </label>
                  <select
                    id="udm-role"
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className={inputCls}
                  >
                    <option value={ROLES.ADMIN}>{t("userDeptManager.roleAdmin")}</option>
                    <option value={ROLES.HR}>{t("userDeptManager.roleHR")}</option>
                    <option value={ROLES.MANAGER}>
                      {t("userDeptManager.roleManager")}
                    </option>
                    <option value={ROLES.STAFF}>{t("userDeptManager.roleStaff")}</option>
                  </select>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {t("userDeptManager.roleHelp")}
                  </p>
                </div>

                <div className="flex items-start gap-2 md:pt-[1.625rem]">
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                  >
                    {editing ? (
                      <LuSave className="h-4 w-4" aria-hidden />
                    ) : (
                      <LuPlus className="h-4 w-4" aria-hidden />
                    )}
                    {editing
                      ? t("userDeptManager.btnUpdate")
                      : t("userDeptManager.btnAdd")}
                  </button>
                  {editing && (
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Hủy
                    </button>
                  )}
                </div>

                {/* Bộ phận */}
                <fieldset className="md:col-span-3">
                  <legend className={labelCls}>
                    {t("userDeptManager.deptLabel", {
                      count: form.departments.length,
                    })}
                  </legend>
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                    {departmentOptions.length === 0 ? (
                      <p className="p-2 text-sm text-slate-500 dark:text-slate-400">
                        {t("userDeptManager.loadingDepts")}
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-6">
                        {departmentOptions.map((dept) => (
                          <label
                            key={dept}
                            className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <input
                              type="checkbox"
                              checked={form.departments.includes(dept)}
                              onChange={() => toggleDepartment(dept)}
                              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                            />
                            <span className="truncate">{dept}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                  {normalizeRole(form.role) === ROLES.MANAGER &&
                    form.departments.length === 0 && (
                      <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                        {t("userDeptManager.minOneDeptManager")}
                      </p>
                    )}
                </fieldset>
              </div>
            </form>
          </section>
        )}

        {/* Table */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-700">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("userDeptManager.tableTitle", {
                count: mappings.length,
              })}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th scope="col" className={thCls}>{t("userDeptManager.colEmail")}</th>
                  <th scope="col" className={thCls}>{t("userDeptManager.colRole")}</th>
                  <th scope="col" className={thCls}>{t("userDeptManager.colDept")}</th>
                  <th scope="col" className={thCls}>{t("userDeptManager.colDesc")}</th>
                  <th scope="col" className={thCls}>{t("userDeptManager.colUpdatedBy")}</th>
                  {canManageMappings && (
                    <th scope="col" className={`${thCls} text-right`}>
                      {t("userDeptManager.colActions")}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {mappings.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canManageMappings ? 6 : 5}
                      className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                    >
                      {canManageMappings
                        ? t("userDeptManager.noMappings")
                        : t("userDeptManager.noMappingsViewOnly")}
                    </td>
                  </tr>
                ) : (
                  mappings.map((dept) => (
                    <tr
                      key={dept.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {dept.email}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {inferRoleFromMapping(dept)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {(Array.isArray(dept.departments) &&
                          dept.departments.length > 0
                            ? dept.departments
                            : dept.department
                              ? [dept.department]
                              : []
                          ).map((d) => (
                            <span
                              key={d}
                              className="inline-flex rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
                            >
                              {d}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
                        {dept.description || "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {dept.updatedBy || "—"}
                      </td>
                      {canManageMappings && (
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEdit(dept)}
                              aria-label={`Sửa ${dept.email}`}
                              title="Sửa"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                            >
                              <LuPencil className="h-4 w-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(dept.id)}
                              aria-label={`Xóa ${dept.email}`}
                              title="Xóa"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-slate-400 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                            >
                              <LuTrash2 className="h-4 w-4" aria-hidden />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Hướng dẫn */}
        <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-900/60">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <LuInfo className="h-4 w-4 text-brand-600 dark:text-brand-200" aria-hidden />
            Hướng dẫn sử dụng
          </h3>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600 marker:text-slate-400 dark:text-slate-400">
            <li>
              <strong className="font-medium text-slate-800 dark:text-slate-200">Vai trò admin:</strong> toàn quyền (và mở trang phân
              quyền này).
            </li>
            <li>
              <strong className="font-medium text-slate-800 dark:text-slate-200">Vai trò manager:</strong> xem và sửa chấm công chỉ
              trong các bộ phận đã chọn (arena); không xóa dòng điểm danh / hồ
              sơ (chỉ Admin/HR).
            </li>
            <li>
              <strong className="font-medium text-slate-800 dark:text-slate-200">Vai trò staff:</strong> chỉ xem, không sửa dữ liệu chấm
              công.
            </li>
            <li>
              <strong className="font-medium text-slate-800 dark:text-slate-200">Bộ phận:</strong> phải khớp cột &quot;Bộ phận&quot;
              trong dữ liệu chấm công; manager bắt buộc chọn ít nhất một bộ phận.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}

export default UserDepartmentManager;
