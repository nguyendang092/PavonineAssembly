import {
  LuBug,
  LuBuilding2,
  LuCalendarDays,
  LuChartColumn,
  LuChartPie,
  LuClipboardList,
  LuClock3,
  LuBox,
  LuFileCheck,
  LuFileText,
  LuGauge,
  LuHouse,
  LuKeyRound,
  LuQrCode,
  LuThermometer,
  LuTrendingUp,
  LuUserRoundPlus,
  LuWarehouse,
} from "react-icons/lu";

/** Icon Lucide cho từng mục menu (theo path, hoặc theo action). */
export const APP_NAV_ICONS = {
  "/": LuHouse,
  "/normal": LuGauge,
  "/s90d-production-report": LuChartColumn,
  "/s95h-production-report": LuChartColumn,
  "/r9j-production-report": LuChartColumn,
  "/performance": LuTrendingUp,
  "/mc-defect-report": LuBug,
  "/attendance-daily-report": LuFileCheck,
  "/nhietdo": LuThermometer,
  "/mold": LuBox,
  "/qr-code-generator": LuQrCode,
  "/form-library": LuFileText,
  "/attendance-list": LuClipboardList,
  "/seasonal-staff-attendance": LuUserRoundPlus,
  openAttendanceStatistics: LuChartPie,
  "/attendance-salary": LuClock3,
  "/annual-leave": LuCalendarDays,
  "/stock-variance": LuWarehouse,
  "/user-department": LuBuilding2,
  "/permission-catalog": LuKeyRound,
};

export function getAppNavIcon(id) {
  return APP_NAV_ICONS[id] ?? LuFileText;
}
