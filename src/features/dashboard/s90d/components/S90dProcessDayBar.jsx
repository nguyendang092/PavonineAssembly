import React, { memo, useCallback, useMemo } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { useReportT } from "../../productionReport/useReportTranslation";
import { resolveNgRateTone } from "../lib/buildS90dDailyRollup";
import { formatS90dMonthDisplayLabel } from "../lib/s90dDateUtils";
import { formatS90dUncappedPct } from "../lib/s90dDisplayUtils";
import S90dDayCalendar from "./S90dDayCalendar";
import S90dDayPopover from "./S90dDayPopover";

const WEEKDAY_DEFAULTS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

/** @typedef {"saved" | "missing" | "dirty"} S90dEntryDayStatus */

/**
 * Thanh chọn ngày của tab nhập công đoạn — cùng khung với tab "Theo ngày":
 *   NGÀY NHẬP  [‹] [📅 T2, 14/12/2026 ▾] [›]   [Hôm nay] [Chưa nhập (3)]   ● Đã nhập
 * Lịch tô màu theo trạng thái nhập của công đoạn: đã nhập (màu theo NG),
 * chưa nhập (viền đứt) và đang sửa chưa lưu.
 */
function S90dProcessDayBar({
  monthKey,
  monthDayKeys = [],
  selectedDateKey,
  onChange,
  dayStatusByKey,
  todayKey = "",
}) {
  const rt = useReportT();
  const selectedIndex = monthDayKeys.indexOf(selectedDateKey);

  const weekdayLabels = useMemo(() => {
    const parts = String(
      rt("dailyWeekdays", WEEKDAY_DEFAULTS.join(",")),
    )
      .split(",")
      .map((part) => part.trim());
    return parts.length === 7 ? parts : WEEKDAY_DEFAULTS;
  }, [rt]);

  const missingKeys = useMemo(
    () =>
      monthDayKeys.filter(
        (dateKey) => dayStatusByKey.get(dateKey)?.status === "missing",
      ),
    [dayStatusByKey, monthDayKeys],
  );

  const statusLabels = useMemo(
    () => ({
      saved: rt("entryStatusSaved", "Đã nhập"),
      missing: rt("entryStatusMissing", "Chưa nhập"),
      dirty: rt("entryStatusDirty", "Chưa lưu"),
    }),
    [rt],
  );

  const getDayInfo = useCallback(
    (dateKey) => {
      const info = dayStatusByKey.get(dateKey);
      if (!info) return { tone: "empty" };
      if (info.status === "dirty") {
        return { tone: "dirty", caption: "✎", label: statusLabels.dirty };
      }
      if (info.status === "missing") {
        return { tone: "missing", label: statusLabels.missing };
      }
      const caption = formatS90dUncappedPct(info.ngRate);
      return {
        tone: resolveNgRateTone(info.ngRate),
        caption,
        label: `${statusLabels.saved} — NG ${caption}`,
      };
    },
    [dayStatusByKey, statusLabels],
  );

  const goTo = useCallback(
    (index) => {
      const dateKey = monthDayKeys[index];
      if (dateKey) onChange(dateKey);
    },
    [monthDayKeys, onChange],
  );

  const jumpToNextMissing = useCallback(() => {
    if (!missingKeys.length) return;
    onChange(
      missingKeys.find((dateKey) => dateKey > selectedDateKey) ?? missingKeys[0],
    );
  }, [missingKeys, onChange, selectedDateKey]);

  const triggerTitle = useMemo(() => {
    const [year, month, day] = String(selectedDateKey).split("-").map(Number);
    if (!year || !month || !day) return selectedDateKey;
    const weekday = weekdayLabels[(new Date(year, month - 1, day).getDay() + 6) % 7];
    return `${weekday}, ${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
  }, [selectedDateKey, weekdayLabels]);

  const currentStatus = dayStatusByKey.get(selectedDateKey)?.status ?? "missing";
  const hasToday = monthDayKeys.includes(todayKey);
  const selectedKeys = useMemo(() => [selectedDateKey], [selectedDateKey]);

  return (
    <section
      className="s90d-dayfilter s90d-dayfilter--entry dashboard-no-print"
      aria-label={rt("processDateFilter", "Chọn ngày")}
    >
      <div className="s90d-dayfilter-main">
        <span className="s90d-dayfilter-label">
          {rt("entryDayLabel", "Ngày nhập")}
        </span>

        <div className="s90d-daystep" role="group">
          <button
            type="button"
            className="s90d-daystep-btn"
            disabled={selectedIndex <= 0}
            onClick={() => goTo(selectedIndex - 1)}
            aria-label={rt("processPrevDay", "Ngày trước")}
            title={rt("processPrevDay", "Ngày trước")}
          >
            <FiChevronLeft aria-hidden="true" />
          </button>

          <S90dDayPopover
            title={triggerTitle}
            disabled={!monthDayKeys.length}
            dialogLabel={rt("processDateFilter", "Chọn ngày")}
          >
            {(close) => (
              <>
                <div className="s90d-dayfilter-pop-head">
                  <strong className="s90d-dayfilter-pop-month">
                    {formatS90dMonthDisplayLabel(monthKey)}
                  </strong>
                </div>

                <S90dDayCalendar
                  monthKey={monthKey}
                  selectedKeys={selectedKeys}
                  validKeys={monthDayKeys}
                  single
                  getDayInfo={getDayInfo}
                  onToggle={(dateKey) => {
                    onChange(dateKey);
                    close();
                  }}
                  autoFocus
                />

                <div className="s90d-dayfilter-info">
                  <span className="s90d-dayfilter-legend" aria-hidden="true">
                    <span className="s90d-dayfilter-dot s90d-dayfilter-dot--good" />
                    {statusLabels.saved}
                    <span className="s90d-dayfilter-dot s90d-dayfilter-dot--missing" />
                    {statusLabels.missing}
                    <span className="s90d-dayfilter-dot s90d-dayfilter-dot--dirty" />
                    {statusLabels.dirty}
                  </span>
                </div>

                <div className="s90d-dayfilter-pop-foot">
                  <span className="s90d-dayfilter-pop-count">
                    {rt("entryProgressShort", "Đã nhập {{done}}/{{total}} ngày", {
                      done: monthDayKeys.length - missingKeys.length,
                      total: monthDayKeys.length,
                    })}
                  </span>
                  <span className="s90d-dayfilter-pop-actions">
                    <button
                      type="button"
                      className="s90d-dayfilter-done"
                      onClick={() => close()}
                    >
                      {rt("dailyPickDone", "Xong")}
                    </button>
                  </span>
                </div>
              </>
            )}
          </S90dDayPopover>

          <button
            type="button"
            className="s90d-daystep-btn"
            disabled={selectedIndex < 0 || selectedIndex >= monthDayKeys.length - 1}
            onClick={() => goTo(selectedIndex + 1)}
            aria-label={rt("processNextDay", "Ngày sau")}
            title={rt("processNextDay", "Ngày sau")}
          >
            <FiChevronRight aria-hidden="true" />
          </button>
        </div>

        <div
          className="s90d-dayfilter-presets"
          role="group"
          aria-label={rt("dailyPresetsLabel", "Chọn nhanh")}
        >
          <button
            type="button"
            className={`s90d-dayfilter-preset${
              selectedDateKey === todayKey ? " is-active" : ""
            }`}
            aria-pressed={selectedDateKey === todayKey}
            disabled={!hasToday}
            onClick={() => onChange(todayKey)}
          >
            {rt("entryPresetToday", "Hôm nay")}
          </button>
          <button
            type="button"
            className="s90d-dayfilter-preset"
            disabled={!missingKeys.length}
            title={rt("entryPresetMissingTitle", "Đến ngày chưa nhập kế tiếp")}
            onClick={jumpToNextMissing}
          >
            {rt("entryPresetMissing", "Chưa nhập")}
            {missingKeys.length ? (
              <span className="s90d-dayfilter-preset-count">
                {missingKeys.length}
              </span>
            ) : null}
          </button>
        </div>

        <span
          className={`s90d-entry-status s90d-entry-status--${currentStatus}`}
          role="status"
          aria-live="polite"
        >
          {statusLabels[currentStatus]}
        </span>
      </div>
    </section>
  );
}

export default memo(S90dProcessDayBar);
