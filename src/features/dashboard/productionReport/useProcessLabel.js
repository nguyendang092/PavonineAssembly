import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useProductionReportContext } from "./ProductionReportContext";

/**
 * Nhãn hiển thị của công đoạn. Báo cáo có thể đặt nhãn riêng qua
 * `processLabels` (vd. R9J: CNC → "CNC", vì areas.CNC đang dịch là "MC").
 */
export function useProcessLabel() {
  const { t } = useTranslation();
  const { processLabels } = useProductionReportContext();
  return useCallback(
    (process) =>
      processLabels?.[process] ??
      t(`areas.${process}`, { defaultValue: process }),
    [processLabels, t],
  );
}
