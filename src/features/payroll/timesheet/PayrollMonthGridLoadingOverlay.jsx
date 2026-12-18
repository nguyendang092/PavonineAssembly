import LoadingBlock from "@/components/ui/LoadingBlock";

/**
 * Đang tải lưới tháng / bảng giờ công ngày — dùng lớp phủ toàn màn chung của `LoadingBlock`.
 * `mode="inline"` giữ một khoảng trống (min-height) tại chỗ để bảng không giật khi hiện;
 * `overlay` / `viewport` không chiếm chỗ (giữ prop cho các nơi đang gọi).
 */
export default function PayrollMonthGridLoadingOverlay({
  active,
  message,
  subtitle,
  mode = "overlay",
  className = "",
}) {
  if (!active) return null;
  return (
    <LoadingBlock
      message={message}
      subtitle={subtitle}
      className={mode === "inline" ? `min-h-[12rem] ${className}` : className}
    />
  );
}
