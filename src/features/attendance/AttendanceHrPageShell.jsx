import { memo, useEffect } from "react";
import { useLocation } from "react-router-dom";
import "./hrPageViewport.css";

/**
 * Khung nội dung các trang HR (điểm danh, giờ công, phép năm) bên trong khung app chung:
 * gắn class cuộn riêng cho vùng chính và cuộn về đầu khi đổi route.
 */
function AttendanceHrPageShell({ children }) {
  const { pathname } = useLocation();

  useEffect(() => {
    const root = document.getElementById("app-main-scroll");
    root?.classList.add("hr-page-scroll-root");
    document.documentElement.classList.add("hr-page-active");

    return () => {
      root?.classList.remove("hr-page-scroll-root");
      document.documentElement.classList.remove("hr-page-active");
    };
  }, []);

  useEffect(() => {
    document.getElementById("hr-page-main-scroll")?.scrollTo(0, 0);
    document.getElementById("app-main-scroll")?.scrollTo(0, 0);
  }, [pathname]);

  return <div className="hr-page-body">{children}</div>;
}

export default memo(AttendanceHrPageShell);
