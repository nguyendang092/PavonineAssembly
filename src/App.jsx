import { useState, useLayoutEffect, useRef, Suspense } from "react";
import { createPortal } from "react-dom";
import Navbar from "@/components/layout/appShell/Navbar";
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
import { routeConfig, PUBLIC_ROUTE_PATHS } from "@/config/routeConfig";
import { APP_LAYOUT_PATHS } from "@/components/layout/sidebar/navConfig";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import LoadingBlock from "@/components/ui/LoadingBlock";
import ErrorBoundary from "@/components/ui/ErrorBoundary";
import { lazyImport } from "@/utils/lazyImport";
import {
  HR_PAGE_MAIN_SCROLL_ID,
  ensureAppWheelScrollForwarding,
  resolveActiveScrollRoot,
} from "@/utils/appScroll";
const AttendanceList = lazyImport(
  () => import("@/features/attendance/list/AttendanceList"),
);
const SeasonalStaffAttendance = lazyImport(
  () => import("@/features/attendance/seasonal/SeasonalStaffAttendance"),
);
const PayrollSalaryCalculator = lazyImport(
  () => import("@/features/payroll/PayrollSalaryCalculator"),
);
const AnnualLeaveManager = lazyImport(
  () => import("@/features/leave/AnnualLeaveManager"),
);
const AttendanceDailyReportPage = lazyImport(
  () => import("@/features/attendance/dailyReport/AttendanceDailyReportPage"),
);

const WorkplaceDashboardNormal = lazyImport(
  () => import("@/features/workplace/WorkplaceDashboardNormal"),
);
const S90DProductionReportPage = lazyImport(
  () => import("@/features/productionReport/pages/S90DProductionReportPage"),
);
const S95HProductionReportPage = lazyImport(
  () => import("@/features/productionReport/pages/S95HProductionReportPage"),
);
const R9JProductionReportPage = lazyImport(
  () => import("@/features/productionReport/pages/R9JProductionReportPage"),
);
const TemperatureMonitor = lazyImport(
  () => import("@/features/temperature/TemperatureMonitor"),
);
const MoldManager = lazyImport(
  () => import("@/features/inventory/MoldManager"),
);
const PerformanceChart = lazyImport(
  () => import("@/features/performance/PerformanceChart"),
);
const QRCodeGenerator = lazyImport(
  () => import("@/features/qrCode/QRCodeGenerator"),
);
const FormLibraryPage = lazyImport(
  () => import("@/features/formLibrary/FormLibraryPage"),
);
const WarehouseInventoryDashboard = lazyImport(
  () => import("@/features/inventory/warehouseInventory"),
);
const MCDefectReportDashboard = lazyImport(
  () => import("@/features/mcDefectReport"),
);
const UserDepartmentManager = lazyImport(
  () => import("@/features/employee/UserDepartmentManager"),
);
const PermissionCatalogPage = lazyImport(
  () => import("@/features/admin/PermissionCatalogPage"),
);
const HomeDashboardPage = lazyImport(
  () => import("@/features/home/HomeDashboardPage"),
);
const AppPageShell = lazyImport(
  () => import("@/components/layout/sidebar/AppPageShell"),
);
const LoginRoute = lazyImport(() => import("@/auth/LoginRoute"));
const NotFoundPage = lazyImport(() => import("@/components/ui/NotFoundPage"));

const AUTH_PATHS = new Set(["/login"]);
const ROUTE_COMPONENTS = {
  WorkplaceDashboardNormal,
  S90DProductionReportPage,
  S95HProductionReportPage,
  R9JProductionReportPage,
  TemperatureMonitor,
  MoldManager,
  PerformanceChart,
  QRCodeGenerator,
  FormLibraryPage,
  WarehouseInventoryDashboard,
  MCDefectReportDashboard,
  AttendanceList,
  SeasonalStaffAttendance,
  PayrollSalaryCalculator,
  AnnualLeaveManager,
  AttendanceDailyReportPage,
  UserDepartmentManager,
  PermissionCatalogPage,
  HomeDashboardPage,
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
      className={`app-header-shell${isScrolled ? " is-scrolled" : ""}`}
      style={{ zIndex: "var(--z-navbar)" }}
    >
      <Navbar user={user} setUser={setUser} userRole={userRole} />
    </div>
  );
}

/** Lỗi ở route ngoài khung sidebar (vd. /login) — đổi URL là tự thoát màn lỗi. */
function RouteErrorBoundary({ children }) {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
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
        <div className="app-root min-h-screen flex flex-col transition-colors duration-200">
          <NavbarShell isScrolled={isScrolled} />

          <MainScrollShell mainScrollRef={mainScrollRef}>
            <RouteErrorBoundary>
              <Suspense fallback={<LoadingBlock className="min-h-[60vh]" />}>
                <Routes>
                  <Route path="/login" element={<LoginRoute />} />
                  <Route
                    path="/email/login"
                    element={<Navigate to="/login" replace />}
                  />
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
                        <AppPageShell />
                      </ProtectedRoute>
                    }
                  >
                    {routeConfig
                      .filter(
                        (r) =>
                          !PUBLIC_ROUTE_PATHS.has(r.path) &&
                          APP_LAYOUT_PATHS.includes(r.path),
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
                        !APP_LAYOUT_PATHS.includes(r.path),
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
            </RouteErrorBoundary>
            <Footer />
          </MainScrollShell>

          <ScrollActionPortal scrollContainerRef={mainScrollRef} />
        </div>
      </Router>
    </UserProvider>
  );
};

export default App;
