import { memo } from "react";
import DebouncedSearchInput from "@/components/ui/DebouncedSearchInput";

/** Ô tìm HR dùng chung — phép năm, điểm danh, giờ công. */
function HrDebouncedSearchField({
  resetKey,
  onDebouncedChange,
  placeholder,
  className,
  ...rest
}) {
  return (
    <DebouncedSearchInput
      resetKey={resetKey}
      onDebouncedChange={onDebouncedChange}
      placeholder={placeholder}
      aria-label={rest["aria-label"] ?? placeholder}
      className={className}
      {...rest}
    />
  );
}

export default memo(HrDebouncedSearchField);
