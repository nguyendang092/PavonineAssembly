import { memo, useCallback, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { prefetchRouteChunk } from "@/config/routeChunkLoaders";

/**
 * Chuột dừng trên mục bao lâu thì mới tải trước code trang (lướt qua thì không tải).
 * Đủ dài để sidebar mở rộng xong: tải trước chèn thêm CSS của trang → trình duyệt tính lại
 * style toàn trang (~50 ms), nếu rơi giữa lúc đang mở sẽ thấy giật.
 */
const HOVER_INTENT_MS = 400;

function runWhenIdle(task) {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(task, { timeout: 400 });
    return () => window.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(task, 0);
  return () => window.clearTimeout(id);
}

/**
 * Link menu sidebar. Tải trước code trang khi chuột DỪNG trên mục (không phải mỗi lần lướt
 * qua) và chạy lúc trình duyệt rảnh — để không chiếm luồng chính lúc sidebar đang mở rộng.
 * Focus bàn phím / chạm thì tải ngay; bấm vào thì `useSidebarCollapse` cũng tải ngay.
 */
function SidebarNavLink({ to, className, children, onPrefetch, ...rest }) {
  const cancelRef = useRef(null);

  const prefetchNow = useCallback(() => {
    prefetchRouteChunk(to);
    onPrefetch?.(to);
  }, [onPrefetch, to]);

  const cancelPending = useCallback(() => {
    cancelRef.current?.();
    cancelRef.current = null;
  }, []);

  const handlePointerEnter = useCallback(() => {
    cancelPending();
    // Server dev: tải trước = nạp hàng trăm module lẻ + chèn CSS → giật khi rê. Chỉ bật ở bản build.
    if (import.meta.env.DEV) return;
    let cancelIdle = null;
    const timer = window.setTimeout(() => {
      cancelIdle = runWhenIdle(() => {
        cancelRef.current = null;
        prefetchNow();
      });
    }, HOVER_INTENT_MS);
    cancelRef.current = () => {
      window.clearTimeout(timer);
      cancelIdle?.();
    };
  }, [cancelPending, prefetchNow]);

  useEffect(() => cancelPending, [cancelPending]);

  return (
    <Link
      to={to}
      className={className}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={cancelPending}
      onFocus={prefetchNow}
      onTouchStart={prefetchNow}
      {...rest}
    >
      {children}
    </Link>
  );
}

export default memo(SidebarNavLink);
