import { memo } from "react";
import { cx, pageTitleCompactClass } from "@/components/ui/uiClasses";

/**
 * Đầu trang dùng chung cho khu Nhân sự (Điểm danh, Thời vụ, Giờ công, Phép năm):
 * tiêu đề gọn + một dòng mô tả (ẩn trên điện thoại), `aside` bên phải (liên kết nhanh…).
 * Nút thao tác của trang nằm trong menu "Công cụ" ở thanh công cụ, không đặt ở đây.
 */
function HrPageHeader({ title, subtitle, aside = null, className = "" }) {
  return (
    <header
      className={cx(
        "shrink-0 border-b border-slate-200 bg-white px-3 py-2 md:px-4 dark:border-slate-700 dark:bg-slate-900",
        className,
      )}
    >
      <div className="flex flex-col gap-0.5 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-2">
        <div className="min-w-0 text-left">
          <h1 className={cx("text-balance", pageTitleCompactClass)}>{title}</h1>
          {subtitle ? (
            <p className="mt-0.5 hidden text-xs leading-snug text-slate-500 md:block dark:text-slate-400">
              {subtitle}
            </p>
          ) : null}
        </div>
        {aside}
      </div>
    </header>
  );
}

export default memo(HrPageHeader);

/** Thanh công cụ dưới đầu trang — cùng một kiểu cho mọi trang Nhân sự. */
export const hrToolbarClass =
  "attendance-toolbar-controls flex shrink-0 flex-col gap-1 border-b border-slate-200/90 bg-white px-1.5 py-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2 md:px-2 dark:border-slate-700/90 dark:bg-slate-900";
