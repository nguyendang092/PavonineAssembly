import { memo } from "react";
import { useTranslation } from "react-i18next";
import {
  buttonClass,
  cx,
  fieldClass,
  labelSmClass,
  pageSubtitleClass,
  pageTitleClass,
} from "@/components/ui/uiClasses";

function TemperatureMonitorTopbar({
  selectedArea,
  selectedMonth,
  onSelectMonth,
  searchMachine,
  onSearchMachineChange,
  onOpenChart,
}) {
  const { t } = useTranslation();

  return (
    <header className="tm-topbar">
      <div className="tm-topbar__inner">
        <div className="tm-topbar__title-block">
          <h1 className={pageTitleClass}>{t("temperatureMonitor.header")}</h1>
          <p className={pageSubtitleClass}>
            {t("temperatureMonitor.pageSubtitle", {
              defaultValue: "Nhập liệu hàng ngày theo thiết bị và tháng",
            })}
          </p>
        </div>

        <div className="tm-topbar__controls">
          <label className="tm-topbar__control">
            <span className={labelSmClass}>
              {t("temperatureMonitor.month")}
            </span>
            <input
              type="month"
              className={fieldClass({
                inline: true,
                className: "min-w-[156px]",
              })}
              value={selectedMonth}
              onChange={(e) => onSelectMonth(e.target.value)}
            />
          </label>

          {selectedArea ? (
            <label className="tm-topbar__control">
              <span className={labelSmClass}>
                {t("temperatureMonitor.searchMachineShort", {
                  defaultValue: "Tìm máy",
                })}
              </span>
              <input
                type="search"
                className={fieldClass({
                  inline: true,
                  className: "min-w-[160px]",
                })}
                value={searchMachine}
                onChange={(e) => onSearchMachineChange(e.target.value)}
                placeholder={t("temperatureMonitor.searchMachinePlaceholder", {
                  defaultValue: "Tìm máy…",
                })}
                autoComplete="off"
              />
            </label>
          ) : null}

          <div className="tm-topbar__control">
            <span
              className={cx(labelSmClass, "invisible select-none")}
              aria-hidden
            >
              {t("temperatureMonitor.month")}
            </span>
            <button
              type="button"
              className={buttonClass({ variant: "primary" })}
              onClick={onOpenChart}
              disabled={!selectedArea}
            >
              {t("temperatureMonitor.viewChart")}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

export default memo(TemperatureMonitorTopbar);
