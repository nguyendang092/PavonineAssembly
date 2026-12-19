import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "@/services/firebase";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LuMoon, LuSearch, LuSun } from "react-icons/lu";
import { changeAppLanguage } from "@/config/i18n";
import { isAdminAccess } from "@/config/authRoles";
import { useTheme } from "@/contexts/ThemeContext";
import { lazyImport } from "@/utils/lazyImport";
import AppLogo from "@/components/layout/appShell/AppLogo";
import AppPageSearch from "@/components/layout/appShell/AppPageSearch";
import AppUserMenu from "@/components/layout/appShell/AppUserMenu";
import { useNavbarHeight } from "./useNavbarHeight";
import { getNavbarUserDisplayName, getNavbarUserRoleLabel } from "./userDisplay";
import "@/components/layout/appShell/appShell.css";
import { buttonClass } from "@/components/ui/uiClasses";

const SignIn = lazyImport(() => import("@/auth/SignIn"));
const ChangePasswordModal = lazyImport(
  () => import("@/auth/ChangePasswordModal"),
);

/**
 * Header khung app (64px): logo, ô tìm trang, ngôn ngữ, giao diện sáng/tối, tài khoản.
 * Menu điều hướng nằm ở sidebar nhiều màu (`AppSidebar`).
 */
export default function Navbar({ user, setUser, userRole }) {
  const { theme, toggleTheme } = useTheme();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [language, setLanguage] = useState(() =>
    i18n.language?.startsWith("ko") ? "ko" : "vi",
  );
  const [signInOpen, setSignInOpen] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const headerRef = useRef(null);
  useNavbarHeight(headerRef);

  useEffect(() => {
    const syncLanguage = (lng) => setLanguage(lng?.startsWith("ko") ? "ko" : "vi");
    syncLanguage(i18n.language);
    i18n.on("languageChanged", syncLanguage);
    return () => i18n.off("languageChanged", syncLanguage);
  }, [i18n]);

  const handleToggleLanguage = useCallback(() => {
    const next = language === "vi" ? "ko" : "vi";
    setLanguage(next);
    changeAppLanguage(next);
  }, [language]);

  const handleSignInSuccess = useCallback(
    (userInfo) => {
      if (setUser) setUser(userInfo);
      setSignInOpen(false);
    },
    [setUser],
  );

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      /* ignore */
    }
    localStorage.removeItem("userLogin");
    if (setUser) setUser(null);
    navigate("/login", { replace: true });
  }, [setUser, navigate]);

  const displayName = useMemo(() => getNavbarUserDisplayName(user), [user]);
  const roleLabel = useMemo(
    () => getNavbarUserRoleLabel(user, userRole),
    [user, userRole],
  );
  const fullLabel = user ? String(user.name ?? "").trim() || user.email || "" : "";
  const isDark = theme === "dark";

  return (
    <>
      <Suspense fallback={null}>
        {signInOpen ? (
          <SignIn onSignIn={handleSignInSuccess} onClose={() => setSignInOpen(false)} />
        ) : null}
        {changePwOpen ? (
          <ChangePasswordModal onClose={() => setChangePwOpen(false)} />
        ) : null}
      </Suspense>

      <header
        ref={headerRef}
        className={`app-header${searchOpen ? " is-searching" : ""}`}
      >
        <AppLogo className="app-header__logo" />

        <AppPageSearch open={searchOpen} onClose={() => setSearchOpen(false)} />

        <div className="app-header__right">
          <button
            type="button"
            className="app-icon-btn app-header__search-btn"
            aria-label={t("appShell.search", "Tìm kiếm")}
            onClick={() => setSearchOpen(true)}
          >
            <LuSearch aria-hidden />
          </button>
          <button
            type="button"
            className="app-lang"
            aria-label={`${t("appShell.switchLanguage", "Đổi ngôn ngữ")}: ${
              language === "vi" ? "Tiếng Việt" : "한국어"
            }`}
            onClick={handleToggleLanguage}
          >
            {language === "vi" ? "VI" : "KO"}
          </button>
          <button
            type="button"
            className="app-icon-btn"
            aria-label={
              isDark
                ? t("navbar.themeSwitchToLight", "Chuyển sang chế độ sáng")
                : t("navbar.themeSwitchToDark", "Chuyển sang chế độ tối")
            }
            onClick={toggleTheme}
          >
            {isDark ? <LuSun aria-hidden /> : <LuMoon aria-hidden />}
          </button>
          {user ? (
            <AppUserMenu
              displayName={displayName}
              fullLabel={fullLabel}
              roleLabel={roleLabel}
              email={user.email}
              showAdminLinks={isAdminAccess(user, userRole)}
              onChangePassword={() => setChangePwOpen(true)}
              onSignOut={handleSignOut}
            />
          ) : (
            <button
              type="button"
              className={buttonClass({ variant: "primary", size: "sm" })}
              onClick={() => setSignInOpen(true)}
            >
              {t("navbar.dangNhap", "Đăng nhập")}
            </button>
          )}
        </div>
      </header>
    </>
  );
}
