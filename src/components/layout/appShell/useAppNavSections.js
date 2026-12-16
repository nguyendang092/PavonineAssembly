import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useUserIdentity, useUserPermissions } from "@/contexts/UserContext";
import { isAdminAccess } from "@/config/authRoles";
import { useTodayDateKeyLocal } from "@/hooks/useTodayDateKeyLocal";
import {
  annualLeavePathForDateKey,
  payrollPathForDateKey,
} from "@/features/leave/annualLeaveCrossLinks";
import { PRODUCTION_SIDEBAR_SECTIONS } from "@/features/production/productionSidebarConfig";

/** Link thật của một mục (một số mục gắn ngày hôm nay vào URL). */
export function resolveNavItemTo(item, todayKey) {
  if (item.resolvePayrollPath) return payrollPathForDateKey(todayKey);
  if (item.resolveAnnualLeavePath) return annualLeavePathForDateKey(todayKey);
  if (item.appendTodayDate) {
    return `${item.path}?date=${encodeURIComponent(todayKey)}`;
  }
  return item.path;
}

export function isNavPathActive(pathname, path) {
  if (!path) return false;
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(`${path}/`);
}

/**
 * Menu chung của khung app: sidebar, ngăn kéo mobile và ô tìm trang dùng cùng một nguồn
 * (`PRODUCTION_SIDEBAR_SECTIONS`), đã lọc quyền admin và dịch nhãn.
 */
export default function useAppNavSections() {
  const { t } = useTranslation();
  const { user } = useUserIdentity();
  const { userRole } = useUserPermissions();
  const todayKey = useTodayDateKeyLocal();
  const isAdmin = isAdminAccess(user, userRole);

  return useMemo(
    () =>
      PRODUCTION_SIDEBAR_SECTIONS.map((section) => ({
        key: section.sectionKey ?? "home",
        title: section.sectionKey
          ? t(section.sectionKey, section.sectionDefault)
          : "",
        items: section.items
          .filter((item) => !item.adminOnly || isAdmin)
          .map((item) => ({
            ...item,
            id: item.path ?? item.action,
            label: t(item.labelKey, item.labelDefault),
            to: item.path ? resolveNavItemTo(item, todayKey) : null,
          })),
      })).filter((section) => section.items.length > 0),
    [isAdmin, t, todayKey],
  );
}
