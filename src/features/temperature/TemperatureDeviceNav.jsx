import { memo } from "react";
import { useTranslation } from "react-i18next";
import { getMachineDisplayName } from "@/features/temperature/temperatureMachineDisplay";
import { navBadgeForSummary } from "./temperatureMonitorUtils";
import { buttonClass, cx, fieldClass } from "@/components/ui/uiClasses";
import { LuCheck } from "react-icons/lu";

function TemperatureDeviceNav({
  selectedArea,
  machines,
  summariesByMachine,
  selectedMachine,
  onSelectMachine,
  canManageMachines,
  isLoading,
  editingMachine,
  editMachineName,
  onEditMachineNameChange,
  onStartEditMachine,
  onCancelEditMachine,
  onConfirmEditMachine,
  onDeleteMachine,
  isAddingMachine,
  onStartAddMachine,
  onCancelAddMachine,
  newMachineName,
  onNewMachineNameChange,
  onAddMachine,
}) {
  const { t } = useTranslation();

  return (
    <nav
      className="tm-card tm-nav"
      aria-label={t("temperatureMonitor.deviceNav")}
    >
      <div className="tm-nav__head">
        {t("temperatureMonitor.deviceList", {
          defaultValue: "Danh sách thiết bị",
        })}{" "}
        ({machines.length})
      </div>

      {!selectedArea ? (
        <p className="tm-nav__empty-hint">
          {t("temperatureMonitor.selectAreaForDevices", {
            defaultValue: "Chọn khu vực để xem thiết bị",
          })}
        </p>
      ) : machines.length === 0 ? (
        <p className="tm-nav__empty-hint">
          {t("temperatureMonitor.noMachineGuide", {
            defaultValue: "Chưa có máy — bấm + để thêm.",
          })}
        </p>
      ) : (
        <ul className="tm-nav__list">
          {machines.map((machine) => {
            const summary = summariesByMachine[machine] ?? {
              filled: 0,
              alerts: 0,
            };
            const badge = navBadgeForSummary(summary);
            const isActive = machine === selectedMachine;

            if (editingMachine === machine) {
              return (
                <li key={machine} className="tm-nav__edit-row">
                  <input
                    className={cx(
                      "tm-nav__edit-input",
                      fieldClass({ size: "sm", inline: true }),
                    )}
                    value={editMachineName}
                    onChange={(e) => onEditMachineNameChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") onConfirmEditMachine(machine);
                      if (e.key === "Escape") onCancelEditMachine();
                    }}
                    autoFocus
                  />
                  <button
                    type="button"
                    className={buttonClass({ size: "sm" })}
                    onClick={() => onConfirmEditMachine(machine)}
                    aria-label={t("common.save")}
                  >
                    <LuCheck aria-hidden />
                  </button>
                </li>
              );
            }

            return (
              <li
                key={machine}
                className={`tm-nav__row${isActive ? " tm-nav__row--active" : ""}`}
              >
                <button
                  type="button"
                  className={`tm-nav__item${isActive ? " tm-nav__item--active" : ""}`}
                  onClick={() => onSelectMachine(machine)}
                >
                  <span className="tm-nav__item-name">
                    {getMachineDisplayName(t, machine)}
                  </span>
                  <span
                    className={`tm-nav__badge tm-nav__badge--${badge}`}
                    title={t(`temperatureMonitor.navBadge.${badge}`, badge)}
                  >
                    {summary.filled}
                  </span>
                </button>
                {canManageMachines && isActive ? (
                  <div className="tm-nav__item-actions">
                    <button
                      type="button"
                      className={buttonClass({ size: "sm" })}
                      onClick={() => onStartEditMachine(machine)}
                      disabled={isLoading}
                    >
                      {t("temperatureMonitor.editMachine", {
                        defaultValue: "Sửa",
                      })}
                    </button>
                    <button
                      type="button"
                      className={buttonClass({
                        variant: "dangerSoft",
                        size: "sm",
                      })}
                      onClick={() => onDeleteMachine(machine)}
                      disabled={isLoading}
                    >
                      {t("temperatureMonitor.deleteMachine", {
                        defaultValue: "Xóa",
                      })}
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {selectedArea ? (
        <div className="tm-nav__footer">
          {canManageMachines && !isAddingMachine ? (
            <button
              type="button"
              className={buttonClass({ size: "sm" })}
              onClick={onStartAddMachine}
              disabled={isLoading}
            >
              + {t("temperatureMonitor.addMachine")}
            </button>
          ) : null}

          {canManageMachines && isAddingMachine ? (
            <>
              <input
                type="text"
                className={cx(
                  "tm-nav__edit-input",
                  fieldClass({ size: "sm", inline: true }),
                )}
                value={newMachineName}
                onChange={(e) => onNewMachineNameChange(e.target.value)}
                placeholder={t("temperatureMonitor.newMachine")}
                disabled={isLoading}
              />
              <button
                type="button"
                className={buttonClass({ size: "sm" })}
                onClick={onAddMachine}
                disabled={isLoading}
              >
                {isLoading
                  ? t("temperatureMonitor.saving")
                  : t("temperatureMonitor.add")}
              </button>
              <button
                type="button"
                className={buttonClass({ size: "sm" })}
                onClick={onCancelAddMachine}
                disabled={isLoading}
              >
                {t("temperatureMonitor.cancel")}
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </nav>
  );
}

export default memo(TemperatureDeviceNav);
