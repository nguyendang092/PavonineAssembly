/** Dynamic import theo path — Vite dedupe chunk với lazyImport trong App.jsx. */
export const ROUTE_CHUNK_LOADERS = {
  "/normal": () => import("@/features/workplace/WorkplaceDashboardNormal"),
  "/s90d-production-report": () =>
    import("@/features/productionReport/pages/S90DProductionReportPage"),
  "/s95h-production-report": () =>
    import("@/features/productionReport/pages/S95HProductionReportPage"),
  "/r9j-production-report": () =>
    import("@/features/productionReport/pages/R9JProductionReportPage"),
  "/nhietdo": () => import("@/features/temperature/TemperatureMonitor"),
  "/mold": () => import("@/features/inventory/MoldManager"),
  "/performance": () => import("@/features/performance/PerformanceChart"),
  "/qr-code-generator": () => import("@/features/qrCode/QRCodeGenerator"),
  "/form-library": () => import("@/features/formLibrary/FormLibraryPage"),
  "/stock-variance": () => import("@/features/inventory/warehouseInventory"),
  "/mc-defect-report": () => import("@/features/mcDefectReport"),
  "/attendance-list": () => import("@/features/attendance/list/AttendanceList"),
  "/seasonal-staff-attendance": () =>
    import("@/features/attendance/seasonal/SeasonalStaffAttendance"),
  "/attendance-salary": () => import("@/features/payroll/PayrollSalaryCalculator"),
  "/annual-leave": () => import("@/features/leave/AnnualLeaveManager"),
  "/attendance-daily-report": () =>
    import("@/features/attendance/dailyReport/AttendanceDailyReportPage"),
  "/user-department": () => import("@/features/employee/UserDepartmentManager"),
  "/permission-catalog": () => import("@/features/admin/PermissionCatalogPage"),
};

const prefetchedPaths = new Set();

function routePathFromTo(to) {
  if (typeof to === "string") {
    return to.split("?")[0];
  }
  if (to && typeof to === "object" && typeof to.pathname === "string") {
    return to.pathname;
  }
  return "";
}

export function prefetchRouteChunk(to) {
  const path = routePathFromTo(to);
  if (!path) return;

  const loader = ROUTE_CHUNK_LOADERS[path];
  if (!loader || prefetchedPaths.has(path)) return;

  prefetchedPaths.add(path);
  void loader().catch(() => {
    prefetchedPaths.delete(path);
  });
}
