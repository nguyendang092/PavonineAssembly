import { cardClass, cx } from "./uiClasses";

/**
 * Thẻ / khối nội dung: bo 12px, viền 1px, không bóng.
 * `title` + `actions` tạo dòng đầu thẻ; `padding={false}` khi bên trong là bảng tràn viền.
 *
 * @param {{ title?: import("react").ReactNode, description?: import("react").ReactNode, actions?: import("react").ReactNode, padding?: boolean, as?: import("react").ElementType, className?: string, children?: import("react").ReactNode }} props
 */
export default function Card({
  title,
  description,
  actions,
  padding = true,
  as: Tag = "section",
  className = "",
  children,
}) {
  const hasHead = title || actions;
  return (
    <Tag className={cx(cardClass, padding && "p-4 sm:p-5", className)}>
      {hasHead ? (
        <div
          className={cx(
            "flex flex-wrap items-start justify-between gap-3",
            padding ? "mb-4" : "px-4 pt-4 sm:px-5 sm:pt-5",
          )}
        >
          <div className="min-w-0">
            {title ? (
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                {description}
              </p>
            ) : null}
          </div>
          {actions ? (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          ) : null}
        </div>
      ) : null}
      {children}
    </Tag>
  );
}
