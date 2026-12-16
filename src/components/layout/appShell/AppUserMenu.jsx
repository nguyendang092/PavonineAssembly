import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LuBuilding2, LuKey, LuKeyRound, LuLogOut } from "react-icons/lu";
import { useOutsideClick } from "@/components/layout/navbar/hooks/useOutsideClick";

function initialsOf(name, email) {
  const words = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${Array.from(words[words.length - 2])[0]}${Array.from(words[words.length - 1])[0]}`.toUpperCase();
  }
  if (words.length === 1) return Array.from(words[0]).slice(0, 2).join("").toUpperCase();
  return (Array.from(String(email ?? ""))[0] ?? "?").toUpperCase();
}

/** Avatar chữ cái + menu tài khoản (đổi mật khẩu, trang quản trị, đăng xuất). */
function AppUserMenu({
  displayName,
  fullLabel,
  roleLabel,
  email,
  showAdminLinks,
  onChangePassword,
  onSignOut,
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useOutsideClick(open, rootRef, close);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const run = (fn) => () => {
    setOpen(false);
    fn();
  };

  const accountLabel = t("navbar.userMenu", "Tài khoản");

  return (
    <div className="app-user" ref={rootRef}>
      <button
        type="button"
        className="app-avatar"
        title={fullLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={fullLabel ? `${accountLabel}: ${fullLabel}` : accountLabel}
        onClick={() => setOpen((v) => !v)}
      >
        {initialsOf(displayName, email)}
      </button>
      {open ? (
        <div className="app-menu" role="menu">
          <div className="app-menu__head">
            <span className="app-menu__name">{fullLabel || displayName}</span>
            <span className="app-menu__role">{roleLabel}</span>
          </div>
          <button type="button" role="menuitem" className="app-menu__item" onClick={run(onChangePassword)}>
            <LuKey aria-hidden />
            {t("navbar.changePassword", "Đổi mật khẩu")}
          </button>
          {showAdminLinks ? (
            <>
              <button
                type="button"
                role="menuitem"
                className="app-menu__item"
                onClick={run(() => navigate("/user-department"))}
              >
                <LuBuilding2 aria-hidden />
                {t("navbar.userDepartment", "Phân quyền User")}
              </button>
              <button
                type="button"
                role="menuitem"
                className="app-menu__item"
                onClick={run(() => navigate("/permission-catalog"))}
              >
                <LuKeyRound aria-hidden />
                {t("navbar.permissionCatalog", "Phân quyền & chức năng")}
              </button>
            </>
          ) : null}
          <div className="app-menu__sep" role="separator" />
          <button type="button" role="menuitem" className="app-menu__item" onClick={run(onSignOut)}>
            <LuLogOut aria-hidden />
            {t("navbar.logOut", "Đăng xuất")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default memo(AppUserMenu);
