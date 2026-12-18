import { useEffect } from "react";
import { db, ref, update } from "@/services/firebase";
import { useFirebaseValue } from "@/hooks/useFirebaseValue";
import {
  buildUserRoleIndex,
  diffUserRoleIndex,
  USER_ROLE_INDEX_ROOT,
} from "./userRoleIndex";

/**
 * Giữ `userRoleIndex` khớp `userDepartments` (Security Rules đọc chỉ mục này để phân quyền ghi).
 * Chạy ở máy Admin khi mở trang Phân quyền User và sau mỗi lần thêm / sửa / xoá mapping.
 * Idempotent: chỉ ghi khi lệch, nhiều Admin cùng mở cũng không sao.
 *
 * @param {{ enabled: boolean, userDepartmentsData: any, userDepartmentsLoading: boolean, userDepartmentsError: any }} params
 */
export function useUserRoleIndexSync({
  enabled,
  userDepartmentsData,
  userDepartmentsLoading,
  userDepartmentsError,
}) {
  const {
    data: indexData,
    loading: indexLoading,
    error: indexError,
  } = useFirebaseValue(USER_ROLE_INDEX_ROOT, { enabled });

  useEffect(() => {
    // Chưa tải xong / lỗi đọc → không so, tránh xoá nhầm cả chỉ mục.
    if (!enabled || userDepartmentsLoading || indexLoading) return;
    if (userDepartmentsError || indexError) return;
    if (userDepartmentsData === undefined || indexData === undefined) return;

    const updates = diffUserRoleIndex(indexData, buildUserRoleIndex(userDepartmentsData));
    if (Object.keys(updates).length === 0) return;
    update(ref(db), updates).catch((err) => {
      console.warn("[userRoleIndex] đồng bộ chỉ mục vai trò thất bại", err);
    });
  }, [
    enabled,
    userDepartmentsData,
    userDepartmentsLoading,
    userDepartmentsError,
    indexData,
    indexLoading,
    indexError,
  ]);
}
