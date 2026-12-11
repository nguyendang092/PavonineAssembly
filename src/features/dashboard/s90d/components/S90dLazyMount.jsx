import React, { memo, useEffect, useRef, useState } from "react";

/**
 * Chỉ dựng nội dung nặng (bảng sản lượng ~600 phần tử DOM / ngày) khi phần tử
 * sắp cuộn vào khung nhìn. Chọn 31 ngày → chỉ ~3 ngày đầu được dựng ngay, các
 * ngày còn lại hiện khung giữ chỗ (giữ nguyên thanh cuộn) rồi dựng dần.
 *
 *  - `eager`      : dựng ngay (các mục đầu danh sách, tránh nhấp nháy).
 *  - `forceMount` : dựng ngay (khi cần chụp ảnh toàn bộ bảng).
 *  - Đã dựng thì giữ nguyên (không dỡ ra khi cuộn đi) để cuộn lại không giật.
 *  - Trình duyệt không có IntersectionObserver → dựng luôn.
 */
function S90dLazyMount({
  children,
  eager = false,
  forceMount = false,
  minHeight = 520,
  rootMargin = "800px 0px",
  className = "",
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(
    eager || typeof IntersectionObserver === "undefined",
  );

  useEffect(() => {
    if (forceMount) setVisible(true);
  }, [forceMount]);

  useEffect(() => {
    if (visible) return undefined;
    const node = ref.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [rootMargin, visible]);

  if (visible || forceMount) {
    return (
      <div ref={ref} className={className || undefined}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={`s90d-lazy-placeholder${className ? ` ${className}` : ""}`}
      style={{ minHeight }}
      aria-busy="true"
      role="presentation"
    >
      <span className="s90d-lazy-placeholder-bar" />
      <span className="s90d-lazy-placeholder-bar s90d-lazy-placeholder-bar--short" />
    </div>
  );
}

export default memo(S90dLazyMount);
