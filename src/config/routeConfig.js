/** Không bọc ProtectedRoute — dùng cho App.jsx */
export const PUBLIC_ROUTE_PATHS = new Set(["/login"]);

// Cấu hình route cho App.jsx (route công khai /login khai báo trực tiếp trong App)
export const routeConfig = [
  { path: "/", element: "HomeDashboardPage" },
  { path: "/normal", element: "WorkplaceDashboardNormal" },
  { path: "/s90d-production-report", element: "S90DProductionReportPage" },
  { path: "/s95h-production-report", element: "S95HProductionReportPage" },
  { path: "/r9j-production-report", element: "R9JProductionReportPage" },
  { path: "/nhietdo", element: "TemperatureMonitor" },
  { path: "/mold", element: "MoldManager" },
  { path: "/performance", element: "PerformanceChart" },
  { path: "/qr-code-generator", element: "QRCodeGenerator" },
  { path: "/form-library", element: "FormLibraryPage" },
  { path: "/stock-variance", element: "WarehouseInventoryDashboard" },
  { path: "/mc-defect-report", element: "MCDefectReportDashboard" },
  { path: "/attendance-list", element: "AttendanceList" },
  { path: "/seasonal-staff-attendance", element: "SeasonalStaffAttendance" },
  { path: "/attendance-salary", element: "PayrollSalaryCalculator" },
  { path: "/annual-leave", element: "AnnualLeaveManager" },
  { path: "/attendance-daily-report", element: "AttendanceDailyReportPage" },
  { path: "/user-department", element: "UserDepartmentManager" },
  { path: "/permission-catalog", element: "PermissionCatalogPage" },
];
