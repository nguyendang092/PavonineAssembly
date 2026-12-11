import React, {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  FiCalendar,
  FiChevronDown,
  FiDownload,
  FiImage,
  FiX,
} from "react-icons/fi";
import { useReportT } from "../../productionReport/useReportTranslation";
import {
  addDateRange,
  formatDateSelectionLabel,
  groupConsecutiveDateKeys,
  isFullSelection,
  normalizeDateSelection,
  pickLastNDateKeys,
  removeDateRange,
  selectDateRange,
  toggleDateKey,
} from "../lib/s90dDaySelection";
import { formatShortDateLabel, formatS90dUncappedPct } from "../lib/s90dDisplayUtils";
import S90dDayCalendar from "./S90dDayCalendar";

const MAX_VISIBLE_CHIPS = 6;

function toggleUnion(selectedKeys, keys, validKeys) {
  return normalizeDateSelection([...selectedKeys, ...keys], validKeys);
}

/** Cảm ứng (không có chuột/Shift) → đổi nội dung gợi ý cho đúng thiết bị. */
function useCoarsePointer() {
  const [coarse, setCoarse] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined;
    const query = window.matchMedia("(pointer: coarse)");
    const onChange = (event) => setCoarse(event.matches);
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);
  return coarse;
}

/**
 * Thanh lọc ngày cho tab "Theo ngày":
 *   [ 📅 12/01 – 12/03, 12/05 · 5 ngày ▾ ]  [Tất cả | 3 ngày | 7 ngày]      [Xuất Excel] [Tải ảnh]
 *   chip: ( 12/01 – 12/03 ✕ ) ( 12/05 ✕ )
 * Lịch nằm trong popover (bottom-sheet trên điện thoại) nên không chiếm chỗ của bảng số liệu.
 */
function S90dDayFilterBar({
  monthKey,
  monthDisplayLabel = "",
  monthDailySummaries = [],
  selectedKeys = [],
  validKeys = [],
  onChange,
  monthAvgNgRate = null,
  onExportExcel = null,
  exportingExcel = false,
  onDownloadAll = null,
  exportingAll = false,
  downloadAllDisabledReason = "",
}) {
  const rt = useReportT();
  const popId = useId();
  const triggerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("pick"); // "pick" | "range"
  const [rangeAnchor, setRangeAnchor] = useState("");
  const coarsePointer = useCoarsePointer();

  const full = isFullSelection(selectedKeys, validKeys);
  const count = selectedKeys.length;

  const close = useCallback(
    ({ restoreFocus = true } = {}) => {
      setOpen(false);
      setRangeAnchor("");
      if (restoreFocus) requestAnimationFrame(() => triggerRef.current?.focus());
    },
    [],
  );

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

  /* --- thao tác chọn --- */
  const handleToggle = useCallback(
    (dateKey) => onChange(toggleDateKey(selectedKeys, dateKey, validKeys)),
    [onChange, selectedKeys, validKeys],
  );
  const handleShiftRange = useCallback(
    (fromKey, toKey) =>
      onChange(addDateRange(selectedKeys, fromKey, toKey, validKeys)),
    [onChange, selectedKeys, validKeys],
  );
  const handleDragRange = useCallback(
    (keys, additive) =>
      onChange(
        additive
          ? toggleUnion(selectedKeys, keys, validKeys)
          : keys,
      ),
    [onChange, selectedKeys, validKeys],
  );
  const handleRangeEnd = useCallback(
    (dateKey) => {
      if (!rangeAnchor) {
        setRangeAnchor(dateKey);
        onChange([dateKey]);
        return;
      }
      onChange(selectDateRange(rangeAnchor, dateKey, validKeys));
      setRangeAnchor("");
    },
    [onChange, rangeAnchor, validKeys],
  );

  const presets = [
    {
      id: "all",
      label: rt("dailyPresetAll", "Tất cả"),
      active: full,
      disabled: !validKeys.length,
      run: () => onChange(null),
    },
    {
      id: "last3",
      label: rt("dailyPresetLast3", "3 ngày"),
      title: rt("dailyPresetLast3Title", "3 ngày gần nhất"),
      active:
        !full &&
        count === Math.min(3, validKeys.length) &&
        pickLastNDateKeys(validKeys, 3).every((key) => selectedKeys.includes(key)),
      disabled: !validKeys.length,
      run: () => onChange(pickLastNDateKeys(validKeys, 3)),
    },
    {
      id: "last7",
      label: rt("dailyPresetLast7", "7 ngày"),
      title: rt("dailyPresetLast7Title", "7 ngày gần nhất"),
      active:
        !full &&
        count === Math.min(7, validKeys.length) &&
        pickLastNDateKeys(validKeys, 7).every((key) => selectedKeys.includes(key)),
      disabled: !validKeys.length,
      run: () => onChange(pickLastNDateKeys(validKeys, 7)),
    },
  ];

  /* --- nhãn nút chọn ngày --- */
  const triggerTitle = !validKeys.length
    ? rt("dailyNoData", "Chưa có số liệu")
    : full
      ? rt("dailyAllDaysWithData", "Tất cả ngày có số liệu")
      : count
        ? formatDateSelectionLabel(selectedKeys)
        : rt("dailyPickPlaceholder", "Chọn ngày");

  const chips = useMemo(
    () => (full ? [] : groupConsecutiveDateKeys(selectedKeys)),
    [full, selectedKeys],
  );

  return (
    <section
      className="s90d-dayfilter dashboard-no-print"
      aria-label={rt("dailyPickDaysLabel", "Chọn ngày xem")}
    >
      <div className="s90d-dayfilter-main">
        <span className="s90d-dayfilter-label">
          {rt("dailyViewDaysShort", "Ngày xem")}
        </span>

        <div className="s90d-dayfilter-picker">
          <button
            ref={triggerRef}
            type="button"
            className={`s90d-dayfilter-trigger${open ? " is-open" : ""}`}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? popId : undefined}
            disabled={!validKeys.length}
            onClick={() => {
              if (open) {
                close({ restoreFocus: false });
              } else {
                setMode("pick"); // luôn mở ở chế độ "Từng ngày" cho dễ đoán
                setOpen(true);
              }
            }}
          >
            <FiCalendar className="s90d-dayfilter-icon" aria-hidden="true" />
            <span className="s90d-dayfilter-trigger-title">{triggerTitle}</span>
            {count ? (
              <span className="s90d-dayfilter-badge">{count}</span>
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
                aria-label={rt("dailyPickDaysLabel", "Chọn ngày xem")}
                className="s90d-dayfilter-pop"
              >
                <div className="s90d-dayfilter-pop-head">
                  <strong className="s90d-dayfilter-pop-month">
                    {monthDisplayLabel}
                  </strong>
                  <div
                    className="s90d-dayfilter-modes"
                    role="group"
                    aria-label={rt("dailyModeLabel", "Cách chọn ngày")}
                  >
                    {[
                      ["pick", rt("dailyModePick", "Từng ngày")],
                      ["range", rt("dailyModeRange", "Khoảng ngày")],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={mode === id}
                        className={`s90d-dayfilter-mode${
                          mode === id ? " is-active" : ""
                        }`}
                        onClick={() => {
                          setMode(id);
                          setRangeAnchor("");
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <S90dDayCalendar
                  monthKey={monthKey}
                  monthDailySummaries={monthDailySummaries}
                  selectedKeys={selectedKeys}
                  validKeys={validKeys}
                  mode={mode}
                  rangeAnchor={rangeAnchor}
                  onToggle={handleToggle}
                  onShiftRange={handleShiftRange}
                  onRangeEnd={handleRangeEnd}
                  onDragRange={handleDragRange}
                  autoFocus
                />

                <div className="s90d-dayfilter-info">
                  <span className="s90d-dayfilter-legend" aria-hidden="true">
                    <span className="s90d-dayfilter-legend-title">
                      {rt("dailyLegendTitle", "Tỷ lệ NG")}
                    </span>
                    <span className="s90d-dayfilter-dot s90d-dayfilter-dot--good" />
                    {rt("dailyToneGood", "Thấp")}
                    <span className="s90d-dayfilter-dot s90d-dayfilter-dot--warn" />
                    {rt("dailyToneWarn", "Vừa")}
                    <span className="s90d-dayfilter-dot s90d-dayfilter-dot--bad" />
                    {rt("dailyToneBad", "Cao")}
                  </span>
                  <span className="s90d-dayfilter-hint">
                    {mode === "range"
                      ? rangeAnchor
                        ? rt("dailyRangePickEnd", "Bấm ngày kết thúc của khoảng")
                        : rt("dailyRangePickStart", "Bấm ngày bắt đầu của khoảng")
                      : coarsePointer
                        ? rt("dailyPickHintTouch", "Bấm để chọn/bỏ chọn")
                        : rt(
                            "dailyPickHint",
                            "Bấm để chọn · kéo chuột để chọn khoảng",
                          )}
                  </span>
                </div>

                <div className="s90d-dayfilter-pop-foot">
                  <span
                    className="s90d-dayfilter-pop-count"
                    role="status"
                    aria-live="polite"
                  >
                    {count
                      ? rt("dailyCountSelected", "Đã chọn {{count}} ngày", { count })
                      : rt("dailyNoneSelected", "Chưa chọn ngày nào")}
                    {full && monthAvgNgRate != null ? (
                      <span className="s90d-dayfilter-pop-note">
                        {" · "}
                        {rt("dailyAvgNgShort", "NG bình quân {{rate}}", {
                          rate: formatS90dUncappedPct(monthAvgNgRate),
                        })}
                      </span>
                    ) : null}
                  </span>
                  <span className="s90d-dayfilter-pop-actions">
                    <button
                      type="button"
                      className="s90d-dayfilter-link"
                      disabled={!count}
                      onClick={() => {
                        setRangeAnchor("");
                        onChange([]);
                      }}
                    >
                      {rt("dailyPresetClear", "Bỏ chọn")}
                    </button>
                    <button
                      type="button"
                      className="s90d-dayfilter-done"
                      onClick={() => close()}
                    >
                      {rt("dailyPickDone", "Xong")}
                    </button>
                  </span>
                </div>
              </div>
            </>
          ) : null}
        </div>

        <div
          className="s90d-dayfilter-presets"
          role="group"
          aria-label={rt("dailyPresetsLabel", "Chọn nhanh")}
        >
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={preset.disabled}
              aria-pressed={preset.active}
              title={preset.title}
              className={`s90d-dayfilter-preset${preset.active ? " is-active" : ""}`}
              onClick={preset.run}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="s90d-dayfilter-actions">
          {onExportExcel ? (
            <button
              type="button"
              className="s90d-dayfilter-export"
              disabled={!count || exportingExcel}
              onClick={onExportExcel}
            >
              <FiDownload className="s90d-btn-icon" aria-hidden="true" />
              <span>
                {exportingExcel
                  ? rt("exportingSummaryExcel", "Đang xuất…")
                  : rt("exportExcelShort", "Xuất Excel")}
              </span>
            </button>
          ) : null}
          {onDownloadAll ? (
            <button
              type="button"
              className="s90d-dayfilter-icon-btn"
              disabled={!count || exportingAll || Boolean(downloadAllDisabledReason)}
              title={
                downloadAllDisabledReason ||
                rt("downloadAllBoardImages", "Tải tất cả bảng")
              }
              aria-label={
                downloadAllDisabledReason ||
                rt("downloadAllBoardImages", "Tải tất cả bảng")
              }
              onClick={onDownloadAll}
            >
              <FiImage className="s90d-btn-icon" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {chips.length >= 2 ? (
        <ul
          className="s90d-dayfilter-chips"
          aria-label={rt("dailySelectedChips", "Các ngày đã chọn")}
        >
          {chips.slice(0, MAX_VISIBLE_CHIPS).map(({ from, to, count: n }) => (
            <li key={from} className="s90d-dayfilter-chip">
              <span>
                {n === 1
                  ? formatShortDateLabel(from)
                  : `${formatShortDateLabel(from)} – ${formatShortDateLabel(to)}`}
              </span>
              <button
                type="button"
                className="s90d-dayfilter-chip-x"
                aria-label={rt("dailyRemoveChip", "Bỏ {{label}}", {
                  label: formatShortDateLabel(from),
                })}
                onClick={() => onChange(removeDateRange(selectedKeys, from, to))}
              >
                <FiX aria-hidden="true" />
              </button>
            </li>
          ))}
          {chips.length > MAX_VISIBLE_CHIPS ? (
            <li className="s90d-dayfilter-chip s90d-dayfilter-chip--more">
              +{chips.length - MAX_VISIBLE_CHIPS}
            </li>
          ) : null}
        </ul>
      ) : null}
    </section>
  );
}

export default memo(S90dDayFilterBar);
