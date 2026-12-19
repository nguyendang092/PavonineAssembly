// Component: ModalHeader — đầu popup dùng chung (thanh màu + ô icon + tiêu đề + nút đóng).
import { useTranslation } from "react-i18next";
import { LuX } from "react-icons/lu";
import IconButton from "./IconButton";
import {
  cx,
  modalAccentBarClass,
  modalHeadTintClass,
  modalIconChipClass,
} from "./uiClasses";

/**
 * @param {object} props
 * @param {import("react").ReactNode} props.title
 * @param {string} [props.titleId] — gắn với `aria-labelledby` của khung popup
 * @param {import("react").ReactNode} [props.subtitle]
 * @param {import("react").ElementType} [props.icon] — icon Lucide
 * @param {"info" | "success" | "warning" | "danger" | "violet"} [props.tone]
 * @param {() => void} [props.onClose] — có thì hiện nút X
 * @param {import("react").ReactNode} [props.actions] — nút phụ cạnh nút X
 * @param {string} [props.className]
 */
export default function ModalHeader({
  title,
  titleId,
  subtitle,
  icon: Icon,
  tone = "info",
  onClose,
  actions,
  className = "",
}) {
  const { t } = useTranslation();
  return (
    <>
      <span aria-hidden className={modalAccentBarClass(tone)} />
      <div
        className={cx(
          "flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-slate-700/80",
          modalHeadTintClass(tone),
          className,
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          {Icon ? (
            <span
              className={cx(
                "h-10 w-10 [&_svg]:h-5 [&_svg]:w-5",
                modalIconChipClass(tone),
              )}
            >
              <Icon aria-hidden />
            </span>
          ) : null}
          <div className="min-w-0">
            <h2
              id={titleId}
              className="truncate text-[17px] font-semibold tracking-tight text-slate-900 dark:text-white"
            >
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>
        {actions || onClose ? (
          <div className="flex shrink-0 items-center gap-1">
            {actions}
            {onClose ? (
              <IconButton
                icon={LuX}
                label={t("common.close", "Đóng")}
                onClick={onClose}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  );
}
