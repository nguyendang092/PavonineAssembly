import React, {
  useState,
  useLayoutEffect,
  useRef,
  Suspense,
} from "react";
import { createPortal } from "react-dom";
import Navbar from "@/components/layout/Navbar";
import BackToTop from "@/components/ui/BackToTop";
import BackToBottom from "@/components/ui/BackToBottom";
import MobileChromeToggle from "@/components/ui/MobileChromeToggle";
import Footer from "@/components/layout/Footer";
import "@/config/i18n";
import {
  UserProvider,
  useUserIdentity,
  useUserPermissions,
} from "@/contexts/UserContext";
import ProtectedRoute from "@/auth/ProtectedRoute";
import { routeConfig, PUBLIC_ROUTE_PATHS } from "@/config/menuConfig";
import { PRODUCTION_LAYOUT_PATHS } from "@/features/production/productionSidebarConfig";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import LoadingBlock from "@/components/ui/LoadingBlock";
import { lazyImport } from "@/utils/lazyImport";
import { HR_PAGE_MAIN_SCROLL_ID, ensureAppWheelScrollForwarding, resolveActiveScrollRoot } from "@/utils/appScroll";
/** Hiệu ứng thời tiết — nạp sau, không chặn lần vẽ đầu. */
const RainFallOverlay = lazyImport(
  () => import("@/components/ui/RainFallOverlay"),
);
const AttendanceList = lazyImport(
  () => import("@/features/attendance/AttendanceList"),
);
const SeasonalStaffAttendance = lazyImport(
  () => import("@/features/attendance/SeasonalStaffAttendance"),
);
const PayrollSalaryCalculator = lazyImport(
  () => import("@/features/payroll/PayrollSalaryCalculator"),
);
const SeasonalPayrollSalaryPage = lazyImport(
  () => import("@/features/payroll/SeasonalPayrollSalaryPage"),
);
const AnnualLeaveManager = lazyImport(
  () => import("@/features/leave/AnnualLeaveManager"),
);
const KoreanTimesheetPage = lazyImport(
  () => import("@/features/attendance/KoreanTimesheetPage"),
);
const AttendanceDashboardPage = lazyImport(
  () => import("@/features/attendance/AttendanceDashboardPage"),
);
const AttendanceDailyReportPage = lazyImport(
  () => import("@/features/attendance/AttendanceDailyReportPage"),
);

const WorkplaceDashboardNormal = lazyImport(
  () => import("@/features/dashboard/WorkplaceDashboardNormal"),
);
const S90DProductionReportPage = lazyImport(
  () => import("@/features/dashboard/S90DProductionReportPage"),
);
const S95HProductionReportPage = lazyImport(
  () => import("@/features/dashboard/S95HProductionReportPage"),
);
const R9JProductionReportPage = lazyImport(
  () => import("@/features/dashboard/R9JProductionReportPage"),
);
const CertificateGenerator1 = lazyImport(
  () => import("@/components/ui/CertificateGenerator1"),
);
const CertificateGenerator2 = lazyImport(
  () => import("@/components/ui/CertificateGenerator2"),
);
const TemperatureMonitor = lazyImport(
  () => import("@/components/ui/TemperatureMonitor"),
);
const MoldManager = lazyImport(
  () => import("@/features/inventory/MoldManager"),
);
const PerformanceChart = lazyImport(
  () => import("@/features/dashboard/PerformanceChart"),
);
const QRCodeGenerator = lazyImport(
  () => import("@/components/ui/QRCodeGenerator"),
);
const FormLibraryPage = lazyImport(
  () => import("@/features/formLibrary/FormLibraryPage"),
);
const WarehouseInventoryDashboard = lazyImport(
  () => import("@/features/dashboard/warehouseInventory"),
);
const InventoryAuditPage = lazyImport(
  () => import("@/features/dashboard/inventoryAudit"),
);
const MCDefectReportDashboard = lazyImport(
  () => import("@/features/dashboard/mcDefectReport"),
);
const UserDepartmentManager = lazyImport(
  () => import("@/features/employee/UserDepartmentManager"),
);
const PermissionCatalogPage = lazyImport(
  () => import("@/features/admin/PermissionCatalogPage"),
);
const NavigationBoardPage = lazyImport(
  () => import("@/features/home/NavigationBoardPage"),
);
const ProductionPageShell = lazyImport(
  () => import("@/features/production/ProductionPageShell"),
);
const LoginRoute = lazyImport(() => import("@/auth/LoginRoute"));
const NotFoundPage = lazyImport(() => import("@/components/ui/NotFoundPage"));

const AUTH_PATHS = new Set(["/login"]);
const NAVBAR_SCROLLED_CLASS =
  "bg-indigo-100/90 backdrop-blur-md border-b border-indigo-200 shadow-md dark:bg-slate-900/85 dark:border-slate-700";
const ROUTE_COMPONENTS = {
  WorkplaceDashboardNormal,
  S90DProductionReportPage,
  S95HProductionReportPage,
  R9JProductionReportPage,
  CertificateGenerator1,
  CertificateGenerator2,
  TemperatureMonitor,
  MoldManager,
  PerformanceChart,
  QRCodeGenerator,
  FormLibraryPage,
  WarehouseInventoryDashboard,
  InventoryAuditPage,
  MCDefectReportDashboard,
  AttendanceList,
  SeasonalStaffAttendance,
  PayrollSalaryCalculator,
  SeasonalPayrollSalaryPage,
  AnnualLeaveManager,
  KoreanTimesheetPage,
  AttendanceDashboardPage,
  AttendanceDailyReportPage,
  UserDepartmentManager,
  PermissionCatalogPage,
  NavigationBoardPage,
};

function ScrollActionPortal({ scrollContainerRef }) {
  const { pathname } = useLocation();
  if (AUTH_PATHS.has(pathname)) return null;

  return createPortal(
    <div
      className="app-scroll-actions pointer-events-auto fixed bottom-2 right-4 flex items-center gap-1.5 sm:right-6"
      style={{ zIndex: "var(--z-scroll-actions)" }}
    >
      <MobileChromeToggle />
      <BackToBottom
        alwaysVisible
        inline
        scrollContainerRef={scrollContainerRef}
      />
      <BackToTop alwaysVisible inline scrollContainerRef={scrollContainerRef} />
    </div>,
    document.body,
  );
}

function NavbarShell({ isScrolled }) {
  const { pathname } = useLocation();
  const { user, setUser } = useUserIdentity();
  const { userRole } = useUserPermissions();
  if (AUTH_PATHS.has(pathname)) return null;
  return (
    <div
      className={`fixed top-0 left-0 w-full transition-all duration-300 ${
        isScrolled ? NAVBAR_SCROLLED_CLASS : "bg-transparent"
      }`}
      style={{ zIndex: "var(--z-navbar)" }}
    >
      <Navbar user={user} setUser={setUser} userRole={userRole} />
    </div>
  );
}

function MainScrollShell({ mainScrollRef, children }) {
  const { pathname } = useLocation();
  const hideNavbar = AUTH_PATHS.has(pathname);
  return (
    <div
      id="app-main-scroll"
      ref={mainScrollRef}
      className="flex-1 min-h-0 overflow-x-hidden overflow-y-auto"
      style={{
        paddingTop: hideNavbar ? "0px" : "var(--app-navbar-height, 4rem)",
      }}
    >
      {children}
    </div>
  );
}

const App = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const mainScrollRef = useRef(null);

  useLayoutEffect(() => {
    const el = mainScrollRef.current;
    if (!el) return undefined;
    el.scrollTo({ top: 0, behavior: "auto" });

    const handleScroll = (event) => {
      const target = event?.target;
      const hrMain =
        target instanceof Element && target.id === HR_PAGE_MAIN_SCROLL_ID
          ? target
          : document.getElementById(HR_PAGE_MAIN_SCROLL_ID);
      const activeRoot = resolveActiveScrollRoot(mainScrollRef);
      const scrollTop =
        activeRoot && activeRoot.scrollTop > 0
          ? activeRoot.scrollTop
          : (hrMain?.scrollTop ?? 0) > 0
            ? hrMain.scrollTop
            : (el?.scrollTop ?? 0);
      const scrolled =
        scrollTop > 4 || (window.scrollY ?? window.pageYOffset ?? 0) > 4;
      setIsScrolled(scrolled);
    };

    handleScroll();
    el.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("scroll", handleScroll, {
      passive: true,
      capture: true,
    });
    const stopWheelForwarding = ensureAppWheelScrollForwarding(() =>
      resolveActiveScrollRoot(mainScrollRef),
    );
    return () => {
      el.removeEventListener("scroll", handleScroll);
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("scroll", handleScroll, true);
      stopWheelForwarding();
    };
  }, []);

  return (
    <UserProvider>
      <Router>
        <div className="min-h-screen flex flex-col bg-gray-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
          <Suspense fallback={null}>
            <RainFallOverlay />
          </Suspense>
          <NavbarShell isScrolled={isScrolled} />

          <MainScrollShell mainScrollRef={mainScrollRef}>
            <Suspense fallback={<LoadingBlock className="min-h-[60vh]" />}>
              <Routes>
                <Route path="/login" element={<LoginRoute />} />
                <Route path="/email/login" element={<Navigate to="/login" replace />} />
                <Route path="/email" element={<Navigate to="/" replace />} />
                <Route
                  path="/ng"
                  element={
                    <ProtectedRoute>
                      <Navigate to="/normal" replace />
                    </ProtectedRoute>
                  }
                />
                {/* Alias: link cũ / bookmark sai → đúng trang điểm danh */}
                <Route
                  path="/attendance-table"
                  element={
                    <ProtectedRoute>
                      <Navigate to="/attendance-list" replace />
                    </ProtectedRoute>
                  }
                />
                <Route
                  element={
                    <ProtectedRoute>
                      <ProductionPageShell />
                    </ProtectedRoute>
                  }
                >
                  {routeConfig
                    .filter(
                      (r) =>
                        !PUBLIC_ROUTE_PATHS.has(r.path) &&
                        PRODUCTION_LAYOUT_PATHS.includes(r.path),
                    )
                    .map((r) => {
                      const RouteComponent = ROUTE_COMPONENTS[r.element];
                      return RouteComponent ? (
                        <Route
                          key={r.path}
                          path={r.path}
                          element={<RouteComponent />}
                        />
                      ) : null;
                    })}
                </Route>
                {routeConfig
                  .filter(
                    (r) =>
                      !PUBLIC_ROUTE_PATHS.has(r.path) &&
                      !PRODUCTION_LAYOUT_PATHS.includes(r.path),
                  )
                  .map((r) => {
                    const RouteComponent = ROUTE_COMPONENTS[r.element];
                    return RouteComponent ? (
                      <Route
                        key={r.path}
                        path={r.path}
                        element={
                          <ProtectedRoute>
                            <RouteComponent />
                          </ProtectedRoute>
                        }
                      />
                    ) : null;
                  })}
                <Route
                  path="*"
                  element={
                    <ProtectedRoute>
                      <NotFoundPage />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </Suspense>
            <Footer />
          </MainScrollShell>

          <ScrollActionPortal scrollContainerRef={mainScrollRef} />
        </div>
      </Router>
    </UserProvider>
  );
};

export default App;
