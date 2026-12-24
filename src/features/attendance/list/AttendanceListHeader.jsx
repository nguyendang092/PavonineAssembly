import { memo } from "react";
import { Link } from "react-router-dom";
import { LuArrowRight } from "react-icons/lu";
import HrPageHeader from "../HrPageHeader";

function AttendanceListHeader({
  headerTitle,
  headerSubtitle,
  counterpartLinkTo,
  counterpartLinkLabelKey,
  counterpartLinkLabelDefault,
  tl,
}) {
  return (
    <HrPageHeader
      title={headerTitle ?? tl("activeEmployeesTitle", "Điểm danh nhân viên")}
      subtitle={
        headerSubtitle ??
        tl("activeEmployeesSubtitle", "Danh sách nhân viên đang làm việc")
      }
      aside={
        counterpartLinkTo ? (
          <nav
            className="flex shrink-0 items-center"
            aria-label={tl("headerQuickLinks", "Liên kết nhanh")}
          >
            <Link
              to={counterpartLinkTo}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline dark:text-brand-200"
            >
              {tl(counterpartLinkLabelKey, counterpartLinkLabelDefault)}
              <LuArrowRight aria-hidden className="h-3.5 w-3.5" />
            </Link>
          </nav>
        ) : null
      }
    />
  );
}

export default memo(AttendanceListHeader);
