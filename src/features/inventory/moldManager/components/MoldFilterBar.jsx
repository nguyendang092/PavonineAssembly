import { useTranslation } from "react-i18next";
import { LuRefreshCw, LuSearch } from "react-icons/lu";
import { cx, fieldClass, iconButtonClass } from "@/components/ui/uiClasses";

export default function MoldFilterBar({
  searchTerm,
  onSearchChange,
  subsidiaryFilter,
  onSubsidiaryChange,
  typeFilter,
  onTypeChange,
  statusFilter,
  onStatusChange,
  subsidiaryOptions,
  typeOptions,
  onReset,
}) {
  const { t } = useTranslation();

  return (
    <div className="mold-filter-bar">
      <div className="mold-filter-search">
        <LuSearch
          className="mold-filter-search-icon"
          size={14}
          aria-hidden="true"
        />
        <input
          className={fieldClass({ inline: true })}
          type="search"
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t(
            "moldManager.searchPlaceholderLong",
            "Tìm theo mã khuôn, model, tên sản phẩm, code…",
          )}
        />
      </div>

      <select
        className={cx("mold-filter-select", fieldClass({ inline: true }))}
        value={subsidiaryFilter}
        onChange={(e) => onSubsidiaryChange(e.target.value)}
        aria-label={t("moldManager.columns.subsidiary")}
      >
        <option value="">
          {t("moldManager.filterBranchAll", "Chi nhánh: Tất cả")}
        </option>
        {subsidiaryOptions.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>

      <select
        className={cx("mold-filter-select", fieldClass({ inline: true }))}
        value={typeFilter}
        onChange={(e) => onTypeChange(e.target.value)}
        aria-label={t("moldManager.columns.type")}
      >
        <option value="">
          {t("moldManager.filterTypeAll", "Loại: Tất cả")}
        </option>
        {typeOptions.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>

      <select
        className={cx("mold-filter-select", fieldClass({ inline: true }))}
        value={statusFilter}
        onChange={(e) => onStatusChange(e.target.value)}
        aria-label={t("moldManager.filterStatus", "Trạng thái")}
      >
        <option value="">
          {t("moldManager.filterStatusAll", "Trạng thái: Tất cả")}
        </option>
        <option value="active">
          {t("moldManager.statusActive", "Đang dùng")}
        </option>
        <option value="maintenance">
          {t("moldManager.statusMaintenance", "Bảo trì")}
        </option>
        <option value="stopped">
          {t("moldManager.statusStopped", "Ngừng dùng")}
        </option>
      </select>

      <button
        type="button"
        className={iconButtonClass({
          size: "lg",
          className: "border border-slate-300 bg-white",
        })}
        onClick={onReset}
        title={t("moldManager.resetFilters", "Đặt lại")}
        aria-label={t("moldManager.resetFilters", "Đặt lại")}
      >
        <LuRefreshCw size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
