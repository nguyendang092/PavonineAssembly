import React, { memo } from "react";
import { Link } from "react-router-dom";

function AttendanceListHeader({
  headerTitle,
  headerSubtitle,
  counterpartLinkTo,
  counterpartLinkLabelKey,
  counterpartLinkLabelDefault,
  tl,
}) {
  return (
    <div className="shrink-0">
      <div className="w-full border-b border-slate-200 bg-white px-3 py-1.5 md:px-4 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-col gap-0.5 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-1">
          <div className="min-w-0 text-left">
            <h1 className="text-balance text-[15px] font-semibold leading-snug tracking-tight text-slate-900 md:text-lg dark:text-slate-50">
              {headerTitle ??
                tl("activeEmployeesTitle", "DANH SÁCH NHÂN VIÊN HIỆN DIỆN")}
            </h1>
            <p className="mt-0 hidden text-[11px] leading-snug text-slate-500 md:mt-0.5 md:block md:text-xs dark:text-slate-400">
              {headerSubtitle ??
                tl("activeEmployeesSubtitle", "List of Active Employees")}
            </p>
          </div>
          {counterpartLinkTo ? (
            <nav
              className="flex w-full shrink-0 flex-row flex-wrap items-center gap-x-1.5 gap-y-0.5 border-t border-slate-100 pt-0.5 text-left sm:mb-0 sm:w-auto sm:flex-nowrap sm:items-end sm:border-0 sm:pt-0 sm:text-right"
              aria-label={tl("headerQuickLinks", "Liên kết nhanh")}
            >
              <Link
                to={counterpartLinkTo}
                className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-brand-600 hover:text-brand-700 hover:underline dark:text-brand-200 sm:justify-end md:text-xs"
              >
                <span aria-hidden>→</span>
                {tl(counterpartLinkLabelKey, counterpartLinkLabelDefault)}
              </Link>
            </nav>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default memo(AttendanceListHeader);
