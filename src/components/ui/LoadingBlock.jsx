import { useEffect, useId, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import AssemblyLineScene from "./AssemblyLineScene";
import {
  getTopLoadingOverlay,
  registerLoadingOverlay,
  subscribeLoadingOverlay,
} from "./loadingOverlayStore";
import "./loadingOverlay.css";

/**
 * Đang tải — một kiểu cho toàn app: lớp phủ toàn màn (nội dung phía sau tối + mờ nhẹ), giữa là
 * thẻ hình băng chuyền (`AssemblyLineScene`) + chữ + ba chấm.
 * - Tại chỗ đặt chỉ còn khối giữ chỗ (`className` như `min-h-[60vh]`, `py-16`) để trang không giật.
 * - Không truyền `message` → "Bạn đợi một chút nhé" + dòng phụ "Đang tải dữ liệu…"; `message={null}` → không chữ.
 * - Nhiều khối cùng lúc chỉ hiện một lớp phủ (khối mở sau cùng).
 * Spinner nhỏ trong nút / thanh công cụ vẫn dùng `LoadingSpinner`.
 *
 * @param {{ message?: import("react").ReactNode, subtitle?: import("react").ReactNode, className?: string, size?: string }} props
 */
export default function LoadingBlock({ message, subtitle, className = "" }) {
  const { t } = useTranslation();
  const id = useId();
  const top = useSyncExternalStore(
    subscribeLoadingOverlay,
    getTopLoadingOverlay,
    getTopLoadingOverlay,
  );

  useEffect(() => registerLoadingOverlay(id), [id]);

  const isDefault = message === undefined;
  const title = isDefault
    ? t("loading.wait", { defaultValue: "Bạn đợi một chút nhé" })
    : message === null || message === false
      ? null
      : message;
  const sub =
    subtitle ??
    (isDefault
      ? t("loading.loading", { defaultValue: "Đang tải dữ liệu..." })
      : null);
  const hasTitle = title != null && title !== "";

  return (
    <>
      <div className={className} aria-hidden="true" />
      {top === id && typeof document !== "undefined"
        ? createPortal(
            <div
              className="app-loading-overlay"
              role="status"
              aria-busy="true"
              aria-live="polite"
            >
              <div className="app-loading-overlay__card">
                <AssemblyLineScene size="lg" />
                {hasTitle ? (
                  <p className="app-loading-overlay__title">{title}</p>
                ) : null}
                {sub ? <p className="app-loading-overlay__sub">{sub}</p> : null}
                {hasTitle || sub ? (
                  <span
                    className="al-dots app-loading-overlay__dots"
                    aria-hidden="true"
                  >
                    <span />
                    <span />
                    <span />
                  </span>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
