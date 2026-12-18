import { memo, useEffect, useLayoutEffect, Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AttendanceStatisticsSidebarProvider } from "@/features/attendance/stats/attendanceStatisticsSidebarContext";
import AppSidebar from "./AppSidebar";
import RouteFallback from "./RouteFallback";
import ErrorBoundary from "@/components/ui/ErrorBoundary";
import "./sidebar.css";
import "./appSidebar.css";
import "./pageViewport.css";

function AppPageShell() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    document
      .getElementById("app-main-scroll")
      ?.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);

  useEffect(() => {
    const root = document.getElementById("app-main-scroll");
    root?.classList.add("production-page-scroll-root");
    document.documentElement.classList.add("production-page-active");

    return () => {
      root?.classList.remove("production-page-scroll-root");
      document.documentElement.classList.remove("production-page-active");
    };
  }, []);

  return (
    <AttendanceStatisticsSidebarProvider>
      <AppSidebar>
        {/* Trang lỗi chỉ thay vùng nội dung — sidebar vẫn dùng được; đổi trang là tự thoát lỗi. */}
        <ErrorBoundary resetKey={pathname}>
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </AppSidebar>
    </AttendanceStatisticsSidebarProvider>
  );
}

export default memo(AppPageShell);
