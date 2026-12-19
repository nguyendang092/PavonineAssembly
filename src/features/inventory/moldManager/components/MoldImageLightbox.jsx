import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { LuImage, LuMaximize2, LuMinimize2 } from "react-icons/lu";
import IconButton from "@/components/ui/IconButton";
import ModalHeader from "@/components/ui/ModalHeader";
import {
  cx,
  modalScrimClass,
  modalSurfaceClass,
} from "@/components/ui/uiClasses";

export default function MoldImageLightbox({ src, alt, onClose }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  if (!src) return null;

  return createPortal(
    <div
      className={cx(
        "mold-modal-backdrop mold-image-lightbox",
        expanded && "mold-image-lightbox--expanded",
        modalScrimClass,
      )}
      onClick={onClose}
      role="presentation"
    >
      <div
        className={cx("mold-image-lightbox-panel", modalSurfaceClass)}
        role="dialog"
        aria-modal="true"
        aria-label={alt || t("moldManager.imagePreview", "Xem ảnh")}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          title={alt || t("moldManager.imagePreview", "Xem ảnh")}
          icon={LuImage}
          onClose={onClose}
          actions={
            <IconButton
              icon={expanded ? LuMinimize2 : LuMaximize2}
              label={
                expanded
                  ? t("moldManager.imageCollapse", "Thu nhỏ")
                  : t("moldManager.imageExpand", "Xem đầy đủ")
              }
              onClick={() => setExpanded((v) => !v)}
            />
          }
        />
        <div className="mold-image-lightbox-body">
          <img src={src} alt={alt || ""} className="mold-image-lightbox-img" />
        </div>
      </div>
    </div>,
    document.body,
  );
}
