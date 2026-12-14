import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useReportT } from "../../productionReport/useReportTranslation";
import { resolveNgRateTone } from "../lib/buildS90dDailyRollup";
import {
  buildMonthCalendarWeeks,
  findNextValidDateKey,
  selectDateRange,
  sortDateKeys,
} from "../lib/s90dDaySelection";
import { formatS90dUncappedPct } from "../lib/s90dDisplayUtils";

function todayDateKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function defaultDayInfo(enabled, daily) {
  if (!enabled) return { tone: "empty" };
  const ngRate = resolveDayNgRate(daily);
  const caption = formatS90dUncappedPct(ngRate);
  return { tone: resolveNgRateTone(ngRate), caption, label: `NG ${caption}` };
}

const WEEKDAY_DEFAULTS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function resolveDayNgRate(daily) {
  const totalQty = Number(daily?.totalRow?.totalQty) || 0;
  const ngQty = Number(daily?.totalRow?.ngQty) || 0;
  if (daily?.totalRow?.ngRatePct != null && daily.totalRow.ngRatePct !== "") {
    return Number(daily.totalRow.ngRatePct);
  }
  return totalQty ? Math.round((ngQty / totalQty) * 1000) / 10 : 0;
}

/**
 * Lưới lịch một tháng, tuần bắt đầu Thứ Hai.
 *  - Chuột: bấm = bật/tắt, Shift+bấm = cộng khoảng, KÉO = chọn khoảng.
 *  - Chế độ "khoảng" (cảm ứng): bấm ngày đầu, bấm ngày cuối.
 *  - Bàn phím: ←→↑↓ di chuyển (bỏ qua ngày trống), Home/End, Enter/Space chọn.
 *    Chỉ MỘT ô nằm trong thứ tự Tab (roving tabindex) để Tab không phải đi qua 31 ô.
 * Chỉ ngày thuộc `validKeys` mới tương tác được.
 *
 *  - `single`     : chọn đúng một ngày (tab nhập công đoạn) — tắt kéo / Shift.
 *  - `getDayInfo` : (dateKey) => { tone, caption, label } để tự tô màu ô
 *                   (mặc định: tô theo tỷ lệ NG của `monthDailySummaries`).
 */
function S90dDayCalendar({
  monthKey,
  monthDailySummaries = [],
  selectedKeys = [],
  validKeys = [],
  mode = "pick",
  rangeAnchor = "",
  onToggle,
  onShiftRange,
  onRangeEnd,
  onDragRange,
  autoFocus = false,
  single = false,
  getDayInfo = null,
}) {
  const rt = useReportT();
  const gridRef = useRef(null);
  const dragRef = useRef(null); // { anchor, moved }
  const suppressClickRef = useRef(false);
  const lastClickedRef = useRef("");
  const [dragPreview, setDragPreview] = useState(null); // Set | null

  const weeks = useMemo(() => buildMonthCalendarWeeks(monthKey), [monthKey]);
  const today = useMemo(() => todayDateKey(), []);
  const summaryByKey = useMemo(
    () => new Map(monthDailySummaries.map((daily) => [daily.dateKey, daily])),
    [monthDailySummaries],
  );
  const selectedSet = useMemo(() => new Set(selectedKeys), [selectedKeys]);
  const validSet = useMemo(() => new Set(validKeys), [validKeys]);
  const sortedValid = useMemo(() => sortDateKeys(validKeys), [validKeys]);

  const initialFocus = useMemo(
    () =>
      sortDateKeys(selectedKeys).find((key) => validSet.has(key)) ||
      sortedValid[0] ||
      "",
    // chỉ tính lúc mở; sau đó focusKey tự quản lý
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [focusKey, setFocusKey] = useState(initialFocus);
  const effectiveFocusKey = validSet.has(focusKey) ? focusKey : sortedValid[0] || "";

  const weekdayLabels = useMemo(() => {
    const raw = rt("dailyWeekdays", WEEKDAY_DEFAULTS.join(","));
    const parts = String(raw).split(",").map((part) => part.trim());
    return parts.length === 7 ? parts : WEEKDAY_DEFAULTS;
  }, [rt]);

  const focusCell = useCallback((dateKey) => {
    setFocusKey(dateKey);
    requestAnimationFrame(() => {
      gridRef.current
        ?.querySelector(`[data-date-key="${dateKey}"]`)
        ?.focus({ preventScroll: true });
    });
  }, []);

  useEffect(() => {
    if (autoFocus && effectiveFocusKey) focusCell(effectiveFocusKey);
    // chỉ khi mở
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --- kéo chuột chọn khoảng --- */
  useEffect(() => {
    const finish = () => {
      const drag = dragRef.current;
      dragRef.current = null;
      setDragPreview(null);
      if (drag?.moved && drag.last) {
        suppressClickRef.current = true;
        onDragRange?.(
          selectDateRange(drag.anchor, drag.last, validKeys),
          drag.additive,
        );
        // click sinh ra sau pointerup → bỏ qua đúng một lần
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
    };
    document.addEventListener("pointerup", finish);
    document.addEventListener("pointercancel", finish);
    return () => {
      document.removeEventListener("pointerup", finish);
      document.removeEventListener("pointercancel", finish);
    };
  }, [onDragRange, validKeys]);

  const handlePointerDown = (dateKey, event) => {
    if (
      single ||
      mode !== "pick" ||
      event.pointerType !== "mouse" ||
      event.button !== 0
    ) {
      return;
    }
    dragRef.current = {
      anchor: dateKey,
      moved: false,
      last: dateKey,
      // giữ Ctrl / Cmd / Shift khi kéo → cộng thêm vào lựa chọn hiện có
      additive: event.ctrlKey || event.metaKey || event.shiftKey,
    };
  };

  const handlePointerEnter = (dateKey) => {
    const drag = dragRef.current;
    if (!drag || (dateKey === drag.anchor && !drag.moved)) return;
    drag.moved = true;
    drag.last = dateKey;
    setDragPreview(new Set(selectDateRange(drag.anchor, dateKey, validKeys)));
  };

  const handleClick = (dateKey, event) => {
    if (suppressClickRef.current) return;
    if (mode === "range") {
      onRangeEnd?.(dateKey);
    } else if (!single && event.shiftKey && lastClickedRef.current) {
      onShiftRange?.(lastClickedRef.current, dateKey);
    } else {
      onToggle?.(dateKey);
    }
    lastClickedRef.current = dateKey;
    setFocusKey(dateKey);
  };

  const handleKeyDown = (dateKey, event) => {
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (event.key in moves) {
      event.preventDefault();
      focusCell(findNextValidDateKey(dateKey, moves[event.key], validKeys));
    } else if (event.key === "Home") {
      event.preventDefault();
      focusCell(sortedValid[0] ?? dateKey);
    } else if (event.key === "End") {
      event.preventDefault();
      focusCell(sortedValid[sortedValid.length - 1] ?? dateKey);
    }
    // Enter / Space → hành vi mặc định của <button> gọi onClick
  };

  return (
    <div
      ref={gridRef}
      className="s90d-daycal-grid"
      role="group"
      aria-label={rt("dailyPickDaysLabel", "Chọn ngày xem")}
    >
      {weekdayLabels.map((label) => (
        <div key={label} className="s90d-daycal-weekday" aria-hidden="true">
          {label}
        </div>
      ))}
      {weeks.flat().map((cell, index) => {
        if (!cell) {
          return (
            <div
              key={`blank-${index}`}
              className="s90d-daycal-blank"
              aria-hidden="true"
            />
          );
        }
        const enabled = validSet.has(cell.dateKey);
        const selected = selectedSet.has(cell.dateKey);
        const previewed = dragPreview?.has(cell.dateKey) ?? false;
        const info = getDayInfo
          ? getDayInfo(cell.dateKey)
          : defaultDayInfo(enabled, summaryByKey.get(cell.dateKey));
        const tone = info?.tone || "empty";
        const isAnchor = mode === "range" && rangeAnchor === cell.dateKey;

        return (
          <button
            key={cell.dateKey}
            type="button"
            data-date-key={cell.dateKey}
            disabled={!enabled}
            tabIndex={cell.dateKey === effectiveFocusKey ? 0 : -1}
            aria-pressed={selected}
            aria-current={cell.dateKey === today ? "date" : undefined}
            aria-label={`${cell.dateKey}${info?.label ? ` — ${info.label}` : ""}`}
            title={
              enabled
                ? info?.label || undefined
                : rt("dailyNoDataDay", "Chưa có số liệu ngày này")
            }
            className={`s90d-daycal-cell s90d-daycal-cell--${tone}${
              selected ? " s90d-daycal-cell--selected" : ""
            }${previewed ? " s90d-daycal-cell--preview" : ""}${
              isAnchor ? " s90d-daycal-cell--anchor" : ""
            }${cell.dateKey === today ? " s90d-daycal-cell--today" : ""}`}
            onPointerDown={(event) => handlePointerDown(cell.dateKey, event)}
            onPointerEnter={() => handlePointerEnter(cell.dateKey)}
            onClick={(event) => handleClick(cell.dateKey, event)}
            onKeyDown={(event) => handleKeyDown(cell.dateKey, event)}
          >
            <span className="s90d-daycal-cell-day">{cell.day}</span>
            <span className="s90d-daycal-cell-rate">{info?.caption ?? ""}</span>
          </button>
        );
      })}
    </div>
  );
}

export default memo(S90dDayCalendar);
