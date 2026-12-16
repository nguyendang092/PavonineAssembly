import { memo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

/** Logo khung app: ô chữ P màu thương hiệu + chữ PAVONINE (chữ V màu lá). */
function AppLogo({ className = "" }) {
  const { t } = useTranslation();
  return (
    <Link
      to="/"
      className={`app-logo ${className}`.trim()}
      aria-label={t("appShell.home", "Trang chủ")}
    >
      <span className="app-logo__mark" aria-hidden>
        P
      </span>
      <span className="app-logo__text" aria-hidden>
        PA<b>V</b>ONINE
      </span>
    </Link>
  );
}

export default memo(AppLogo);
