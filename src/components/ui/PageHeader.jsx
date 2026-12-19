import { cx, pageSubtitleClass, pageTitleClass } from "./uiClasses";

/**
 * Đầu trang chuẩn: h1 24px + một dòng mô tả, hành động bên phải (nút chính đứng cuối).
 * Không kicker IN HOA, không emoji, không lặp logo.
 *
 * @param {{ title: import("react").ReactNode, subtitle?: import("react").ReactNode, actions?: import("react").ReactNode, className?: string }} props
 */
export default function PageHeader({
  title,
  subtitle,
  actions,
  className = "",
}) {
  return (
    <header
      className={cx(
        "mb-5 flex flex-wrap items-end justify-between gap-3",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className={pageTitleClass}>{title}</h1>
        {subtitle ? <p className={pageSubtitleClass}>{subtitle}</p> : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}
