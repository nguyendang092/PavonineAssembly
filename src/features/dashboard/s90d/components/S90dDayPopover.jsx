import React, { memo, useCallback, useEffect, useId, useRef, useState } from "react";
import { FiCalendar, FiChevronDown } from "react-icons/fi";

/**
 * Nút mở lịch + popover (bottom-sheet trên điện thoại) dùng chung cho thanh chọn
 * ngày của tab "Theo ngày" và các tab nhập công đoạn.
 *
 * `children(close)` dựng nội dung popover; chỉ dựng khi mở để không tốn DOM.
 */
function S90dDayPopover({
  title,
  badge = null,
  disabled = false,
  dialogLabel = "",
  onOpen,
  className = "",
  children,
}) {
  const popId = useId();
  const triggerRef = useRef(null);
  const [open, setOpen] = useState(false);

  const close = useCallback(({ restoreFocus = true } = {}) => {
    setOpen(false);
    if (restoreFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [close, open]);

  return (
    <div className={`s90d-dayfilter-picker${className ? ` ${className}` : ""}`}>
      <button
        ref={triggerRef}
        type="button"
        className={`s90d-dayfilter-trigger${open ? " is-open" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        disabled={disabled}
        onClick={() => {
          if (open) {
            close({ restoreFocus: false });
            return;
          }
          onOpen?.();
          setOpen(true);
        }}
      >
        <FiCalendar className="s90d-dayfilter-icon" aria-hidden="true" />
        <span className="s90d-dayfilter-trigger-title">{title}</span>
        {badge != null ? (
          <span className="s90d-dayfilter-badge">{badge}</span>
        ) : null}
        <FiChevronDown className="s90d-dayfilter-caret" aria-hidden="true" />
      </button>

      {open ? (
        <>
          <div
            className="s90d-dayfilter-backdrop"
            onClick={() => close()}
            aria-hidden="true"
          />
          <div
            id={popId}
            role="dialog"
            aria-modal="false"
            aria-label={dialogLabel}
            className="s90d-dayfilter-pop"
          >
            {children(close)}
          </div>
        </>
      ) : null}
    </div>
  );
}

export default memo(S90dDayPopover);
