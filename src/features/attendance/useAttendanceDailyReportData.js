import { useCallback, useMemo } from "react";
import { useFirebaseOnce } from "@/hooks/useFirebaseOnce";
import { buildAttendanceDailyReportCacheKey } from "@/utils/queryCache";
import {
  getIsCompensatoryDayFromRaw,
  getIsHolidayDayFromRaw,
  getIsOffDayFromRaw,
} from "./attendanceDayMeta";

const EMPTY_DAY_META = Object.freeze({
  isOffDay: false,
  isHolidayDay: false,
  isCompensatoryDay: false,
});

/**
 * Tải điểm danh ngày — cả 정규직 (`attendance`) và 일용직 (`seasonalAttendance`), song song.
 *
 * Trả snapshot thô (`regularRaw` / `seasonalRaw`) để báo cáo tính trực tiếp 1 lượt
 * (`buildAttendanceDailyReportFromRaw`) — không dựng/sắp xếp hàng UI như bảng điểm danh.
 *
 * - `ready`: cả 2 nguồn đã về cho đúng ngày đang chọn → mới tính báo cáo (tránh tính 2 lần
 *   và tránh hiện số liệu thiếu thời vụ trong tích tắc).
 * - `switching`: đang đổi ngày, dữ liệu trên màn hình vẫn là của ngày trước.
 */
export function useAttendanceDailyReportData(dateKey) {
  const regularPath = dateKey ? `attendance/${dateKey}` : null;
  const seasonalPath = dateKey ? `seasonalAttendance/${dateKey}` : null;

  const regularFetch = useFirebaseOnce(regularPath, [dateKey], {
    cacheKey: dateKey
      ? buildAttendanceDailyReportCacheKey("attendance", dateKey)
      : undefined,
  });
  const seasonalFetch = useFirebaseOnce(seasonalPath, [dateKey], {
    cacheKey: dateKey
      ? buildAttendanceDailyReportCacheKey("seasonalAttendance", dateKey)
      : undefined,
  });

  const regularCurrent = Boolean(dateKey) && regularFetch.dataPath === regularPath;
  const seasonalCurrent =
    Boolean(dateKey) && seasonalFetch.dataPath === seasonalPath;
  const ready = regularCurrent && seasonalCurrent;
  const hasAnyData =
    regularFetch.dataPath != null || seasonalFetch.dataPath != null;

  /** Lần đầu, chưa có gì để hiển thị. */
  const loading = Boolean(dateKey) && !ready && !hasAnyData;
  /** Đổi ngày: vẫn giữ báo cáo cũ (làm mờ) cho tới khi ngày mới về đủ. */
  const switching = Boolean(dateKey) && !ready && hasAnyData;
  const isRevalidating =
    Boolean(dateKey) &&
    (regularFetch.isRevalidating || seasonalFetch.isRevalidating);
  const error = regularFetch.error || seasonalFetch.error || "";

  const refresh = useCallback(() => {
    regularFetch.refresh();
    seasonalFetch.refresh();
  }, [regularFetch, seasonalFetch]);

  const dayMeta = useMemo(
    () =>
      error
        ? EMPTY_DAY_META
        : {
            isOffDay: getIsOffDayFromRaw(regularFetch.data),
            isHolidayDay: getIsHolidayDayFromRaw(regularFetch.data),
            isCompensatoryDay: getIsCompensatoryDayFromRaw(regularFetch.data),
          },
    [error, regularFetch.data],
  );

  return {
    loading,
    switching,
    ready,
    isRevalidating,
    refresh,
    error,
    regularRaw: error ? null : (regularFetch.data ?? null),
    seasonalRaw: error ? null : (seasonalFetch.data ?? null),
    dayMeta,
  };
}
