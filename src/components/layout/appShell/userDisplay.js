import { isAdminOrHR, normalizeRole, ROLES } from "@/config/authRoles";

export function getNavbarUserDisplayName(user) {
  if (!user) return "";
  const name = String(user.name ?? "").trim();
  if (name) return name;
  const email = String(user.email ?? "").trim();
  const at = email.indexOf("@");
  return at > 0 ? email.slice(0, at) : email;
}

export function getNavbarUserRoleLabel(user, userRole) {
  const role = normalizeRole(userRole);
  if (isAdminOrHR(user) || role === ROLES.ADMIN) return "ADMINISTRATOR";
  if (role === ROLES.HR) return "HR";
  if (role === ROLES.MANAGER) return "MANAGER";
  if (role === ROLES.STAFF) return "STAFF";
  return "USER";
}

