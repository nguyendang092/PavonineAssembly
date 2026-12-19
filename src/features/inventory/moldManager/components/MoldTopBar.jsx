import { useTranslation } from "react-i18next";
import { LuDownload, LuPlus } from "react-icons/lu";
import {
  buttonClass,
  pageSubtitleClass,
  pageTitleClass,
} from "@/components/ui/uiClasses";

function RulerIcon() {
  return (
    <svg
      className="mold-topbar-ruler"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect x="3" y="8" width="18" height="8" rx="1" stroke="currentColor" strokeWidth="1.5" />
      {[6, 9, 12, 15, 18].map((x) => (
        <line
          key={x}
          x1={x}
          y1="8"
          x2={x}
          y2={x % 3 === 0 ? 12 : 10}
          stroke="currentColor"
          strokeWidth="1.2"
        />
      ))}
    </svg>
  );
}

export default function MoldTopBar({
  subtitle,
  onExport,
  exportDisabled = false,
  exporting = false,
  onAddNew,
  showAddButton,
}) {
  const { t } = useTranslation();

  return (
    <header className="mold-topbar">
      <div className="mold-topbar-title-wrap">
        <RulerIcon />
        <div>
          <h1 className={pageTitleClass}>{t("moldManager.title")}</h1>
          {subtitle ? <p className={pageSubtitleClass}>{subtitle}</p> : null}
        </div>
      </div>

      <div className="mold-topbar-actions">
        <button
          type="button"
          className={buttonClass()}
          onClick={onExport}
          disabled={exportDisabled}
        >
          <LuDownload size={14} aria-hidden="true" />
          {exporting
            ? t("moldManager.exportingExcel", { defaultValue: "Đang xuất Excel…" })
            : t("moldManager.exportExcel")}
        </button>
        {showAddButton ? (
          <button type="button" className={buttonClass({ variant: "primary" })} onClick={onAddNew}>
            <LuPlus size={14} aria-hidden="true" />
            {t("moldManager.addNewLabel", "Thêm khuôn mới")}
          </button>
        ) : null}
      </div>
    </header>
  );
}
