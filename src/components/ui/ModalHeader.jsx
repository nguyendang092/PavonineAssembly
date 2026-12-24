// Component: ModalHeader — đầu popup dùng chung (thanh màu + ô icon + tiêu đề + nút đóng).
// `emphasis="solid"`: dải nền brand đặc, chữ trắng — kiểu đầu popup của khu nhân sự.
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
 * @param {"soft" | "solid"} [props.emphasis] — `solid`: nền brand đặc, chữ trắng (khu nhân sự)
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
  emphasis = "soft",
  className = "",
}) {
  const { t } = useTranslation();
  const solid = emphasis === "solid";
  return (
    <>
      {solid ? null : (
        <span aria-hidden className={modalAccentBarClass(tone)} />
      )}
      <div
        className={cx(
          "flex shrink-0 items-center justify-between gap-3 border-b px-5 py-4",
          solid
            ? "border-brand-700 bg-brand-600 text-white dark:border-brand-800 dark:bg-brand-700"
            : cx(
                "border-slate-200/80 dark:border-slate-700/80",
                modalHeadTintClass(tone),
              ),
          className,
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          {Icon ? (
            <span
              className={cx(
                "h-10 w-10 [&_svg]:h-5 [&_svg]:w-5",
                solid
                  ? "inline-flex shrink-0 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-inset ring-white/25"
                  : modalIconChipClass(tone),
              )}
            >
              <Icon aria-hidden />
            </span>
          ) : null}
          <div className="min-w-0">
            <h2
              id={titleId}
              className={cx(
                "truncate text-[17px] font-semibold tracking-tight",
                solid ? "text-white" : "text-slate-900 dark:text-white",
              )}
            >
              {title}
            </h2>
            {subtitle ? (
              <p
                className={cx(
                  "mt-0.5 text-xs",
                  solid
                    ? "text-brand-100"
                    : "text-slate-500 dark:text-slate-400",
                )}
              >
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>
        {actions || onClose ? (
          <div
            className={cx(
              "flex shrink-0 items-center gap-1",
              solid &&
                "[&>button]:!border-white/30 [&>button]:!bg-transparent [&>button]:!text-white [&>button:hover]:!bg-white/15",
            )}
          >
            {actions}
            {onClose ? (
              <IconButton
                icon={LuX}
                tone={solid ? "onDark" : "neutral"}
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
