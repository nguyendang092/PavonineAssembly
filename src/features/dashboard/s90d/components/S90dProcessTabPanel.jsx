import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useProductionReportContext } from "../../productionReport/ProductionReportContext";
import { useReportT } from "../../productionReport/useReportTranslation";
import { useProcessLabel } from "../../productionReport/useProcessLabel";
import { buildProcessShiftSummaryFromManual } from "../lib/buildS90dFromManual";
import {
  clampDateKeyToMonth,
  formatS90dDailyDateLabel,
  pickDefaultDateKey,
} from "../lib/s90dDateUtils";
import { formatS90dQty, formatS90dUncappedPct } from "../lib/s90dDisplayUtils";
import {
  createEmptyProcessDayEntry,
  resolveProcessBoards,
  updateProcessMonthShiftField,
} from "../lib/s90dManualEntries";
import { filterSpecsBySummaryViewGroup } from "../lib/s90dManualEntryReportConfig";
import { orderBoardsByCodeSlot } from "../lib/s90dEntryBoardSpecs";
import S90dProcessDayBar from "./S90dProcessDayBar";
import S90dProcessShiftTable from "./S90dProcessShiftTable";
import S90dStatStrip from "./S90dStatStrip";
import { useS90dInputCellNav } from "./useS90dInputCellNav";

const EMPTY_SET = new Set();

function ngRatePct(ngQty, totalQty) {
  return totalQty ? Math.round((ngQty / totalQty) * 1000) / 10 : 0;
}

/**
 * Số liệu đã lưu của một công đoạn theo từng ngày (lấy từ bảng tổng hợp tháng).
 * @returns {Map<string, { totalQty: number, ngQty: number }>}
 */
function collectSavedProcessDays(monthDailySummaries, process) {
  const byDate = new Map();
  for (const daily of monthDailySummaries ?? []) {
    const row = daily?.processRows?.find((item) => item?.process === process);
    const totalQty = Number(row?.totalQty) || 0;
    if (totalQty > 0) {
      byDate.set(daily.dateKey, { totalQty, ngQty: Number(row.ngQty) || 0 });
    }
  }
  return byDate;
}

/**
 * Một bảng nhập: tự tính tóm tắt và chỉ dựng lại khi chính bảng đó đổi
 * (các bảng khác giữ nguyên tham chiếu nhờ cập nhật dạng structural sharing).
 */
const ProcessBoardCard = memo(function ProcessBoardCard({
  board,
  process,
  dateKey,
  boardIndex,
  boardCount,
  onFieldChange,
}) {
  const summary = useMemo(
    () =>
      buildProcessShiftSummaryFromManual({
        boardEntry: board,
        process,
        dateLabel: formatS90dDailyDateLabel(dateKey),
      }),
    [board, dateKey, process],
  );
  const handleShiftFieldChange = useCallback(
    (shiftSlot, field, value) => onFieldChange(board.id, shiftSlot, field, value),
    [board.id, onFieldChange],
  );

  return (
    <S90dProcessShiftTable
      processSummary={summary}
      dateKey={dateKey}
      boardLabel={board.label || board.productCode}
      boardIndex={boardIndex}
      boardCount={boardCount}
      editable
      onShiftFieldChange={handleShiftFieldChange}
    />
  );
});

export default function S90dProcessTabPanel({
  process,
  monthKey,
  monthDayKeys,
  monthDailySummaries = [],
  todayKey = "",
  processSyncRevision = 0,
  getProcessEntry,
  onSave,
  saving = false,
  saveProcessDraft,
  loadProcessDraft,
  clearProcessDraft,
  viewGroup = "",
  onDirtyChange,
  saveRef,
  jumpDateKey = "",
  jumpNonce = 0,
}) {
  const rt = useReportT();
  const {
    defaultProductCode,
    usesFixedBoardSpecs = false,
    entryCodeSlotDisplayOrder = null,
  } = useProductionReportContext();
  const [localByDate, setLocalByDate] = useState({});
  // Các ngày đã sửa mà chưa lưu: state để lịch/trạng thái hiển thị, ref để
  // effect & lưu đọc giá trị mới nhất mà không phải đăng ký lại.
  const [dirtyKeys, setDirtyKeys] = useState(EMPTY_SET);
  const dirtyKeysRef = useRef(dirtyKeys);
  dirtyKeysRef.current = dirtyKeys;
  const [selectedDateKey, setSelectedDateKey] = useState(() =>
    pickDefaultDateKey(monthDayKeys),
  );
  const navRootRef = useRef(null);
  useS90dInputCellNav(navRootRef);

  const isDirty = dirtyKeys.size > 0;
  const processLabelOf = useProcessLabel();
  const processLabel = processLabelOf(process);

  const hydrateDayEntry = useCallback(
    (dateKey) => {
      const boards = resolveProcessBoards(
        getProcessEntry(dateKey, process),
        process,
        defaultProductCode,
      );
      if (usesFixedBoardSpecs) return { boards };
      return {
        boards: boards.map((board) =>
          String(board.productCode ?? "").trim() === "S90D"
            ? { ...board, productCode: defaultProductCode }
            : board,
        ),
      };
    },
    [defaultProductCode, getProcessEntry, process, usesFixedBoardSpecs],
  );

  // Khôi phục bản nháp (nếu có) khi đổi công đoạn / tháng.
  useEffect(() => {
    const draft = loadProcessDraft?.(process, monthKey);
    const draftDays = draft?.localByDate ?? {};
    const draftKeys = Object.keys(draftDays);
    if (draftKeys.length) {
      setLocalByDate(
        Object.fromEntries(
          draftKeys.map((dateKey) => [
            dateKey,
            {
              boards: resolveProcessBoards(
                draftDays[dateKey],
                process,
                defaultProductCode,
              ),
            },
          ]),
        ),
      );
      setDirtyKeys(new Set(draft.dirtyDateKeys ?? draftKeys));
      setSelectedDateKey(
        clampDateKeyToMonth(
          draft.selectedDateKey || pickDefaultDateKey(monthDayKeys),
          monthDayKeys,
        ),
      );
      return;
    }
    setLocalByDate({});
    setDirtyKeys(EMPTY_SET);
    setSelectedDateKey(pickDefaultDateKey(monthDayKeys));
    // Chỉ chạy khi đổi công đoạn/tháng — không nạp lại nháp mỗi lần monthDayKeys đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadProcessDraft, monthKey, process]);

  // Nạp số liệu đã lưu cho ngày đang xem (không đè lên ngày đang sửa dở).
  useEffect(() => {
    if (dirtyKeysRef.current.has(selectedDateKey)) return;
    setLocalByDate((prev) => ({
      ...prev,
      [selectedDateKey]: hydrateDayEntry(selectedDateKey),
    }));
  }, [hydrateDayEntry, processSyncRevision, selectedDateKey]);

  useEffect(() => {
    setSelectedDateKey((prev) => clampDateKeyToMonth(prev, monthDayKeys));
  }, [monthDayKeys]);

  useEffect(() => {
    if (jumpDateKey && monthDayKeys.includes(jumpDateKey)) {
      setSelectedDateKey(jumpDateKey);
    }
  }, [jumpDateKey, jumpNonce, monthDayKeys]);

  // Tự lưu nháp vào máy 2 giây sau lần sửa cuối.
  useEffect(() => {
    if (!isDirty || !saveProcessDraft) return undefined;
    const timer = window.setTimeout(() => {
      saveProcessDraft(process, monthKey, {
        localByDate: Object.fromEntries(
          [...dirtyKeys]
            .filter((dateKey) => localByDate[dateKey])
            .map((dateKey) => [dateKey, localByDate[dateKey]]),
        ),
        dirtyDateKeys: [...dirtyKeys],
        selectedDateKey,
        savedAt: Date.now(),
      });
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [
    dirtyKeys,
    isDirty,
    localByDate,
    monthKey,
    process,
    saveProcessDraft,
    selectedDateKey,
  ]);

  const selectedBoards = useMemo(
    () =>
      localByDate[selectedDateKey]?.boards ??
      createEmptyProcessDayEntry(process, defaultProductCode).boards,
    [defaultProductCode, localByDate, process, selectedDateKey],
  );
  const visibleBoards = useMemo(
    () =>
      orderBoardsByCodeSlot(
        filterSpecsBySummaryViewGroup(selectedBoards, viewGroup),
        entryCodeSlotDisplayOrder,
      ),
    [entryCodeSlotDisplayOrder, selectedBoards, viewGroup],
  );

  const updateShiftField = useCallback(
    (boardId, shiftSlot, field, value) => {
      setDirtyKeys((prev) =>
        prev.has(selectedDateKey) ? prev : new Set(prev).add(selectedDateKey),
      );
      setLocalByDate((prev) =>
        updateProcessMonthShiftField(
          prev,
          selectedDateKey,
          process,
          boardId,
          shiftSlot,
          field,
          value,
          defaultProductCode,
        ),
      );
    },
    [defaultProductCode, process, selectedDateKey],
  );

  const handleSave = useCallback(async () => {
    if (!isDirty || saving) return;
    const payload = Object.fromEntries(
      [...dirtyKeys]
        .filter((dateKey) => localByDate[dateKey] !== undefined)
        .map((dateKey) => [dateKey, localByDate[dateKey]]),
    );
    try {
      await onSave?.(payload);
      setDirtyKeys(EMPTY_SET);
      clearProcessDraft?.(process, monthKey);
    } catch {
      // Giữ trạng thái chưa lưu nếu Firebase lỗi.
    }
  }, [
    clearProcessDraft,
    dirtyKeys,
    isDirty,
    localByDate,
    monthKey,
    onSave,
    process,
    saving,
  ]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  useEffect(() => {
    if (!saveRef) return undefined;
    saveRef.current = handleSave;
    return () => {
      saveRef.current = null;
    };
  }, [handleSave, saveRef]);

  /* --- trạng thái nhập theo ngày + số liệu tháng của công đoạn --- */
  const savedDays = useMemo(
    () => collectSavedProcessDays(monthDailySummaries, process),
    [monthDailySummaries, process],
  );

  const dayStatusByKey = useMemo(() => {
    const map = new Map();
    for (const dateKey of monthDayKeys) {
      const saved = savedDays.get(dateKey);
      if (dirtyKeys.has(dateKey)) {
        map.set(dateKey, { status: "dirty" });
      } else if (saved) {
        map.set(dateKey, {
          status: "saved",
          ngRate: ngRatePct(saved.ngQty, saved.totalQty),
        });
      } else {
        map.set(dateKey, { status: "missing" });
      }
    }
    return map;
  }, [dirtyKeys, monthDayKeys, savedDays]);

  const statItems = useMemo(() => {
    let totalQty = 0;
    let ngQty = 0;
    for (const day of savedDays.values()) {
      totalQty += day.totalQty;
      ngQty += day.ngQty;
    }
    const dayCount = monthDayKeys.length;
    const enteredDays = monthDayKeys.filter((key) => savedDays.has(key)).length;
    const missingDays = dayCount - enteredDays;
    return [
      {
        id: "total",
        tone: "total",
        label: rt("entryMonthCumulative", "Lũy kế tháng · {{process}}", {
          process: processLabel,
        }),
        value: formatS90dQty(totalQty),
        hint: rt("dailyMonthActiveDays", "{{count}} ngày đã nhập", {
          count: enteredDays,
        }),
      },
      {
        id: "ng",
        tone: "ng",
        label: rt("dailyMonthNgTotal", "Tổng NG lũy kế"),
        value: formatS90dQty(ngQty),
        hint: rt("entryAvgNgRate", "Tỷ lệ NG bình quân {{rate}}", {
          rate: formatS90dUncappedPct(ngRatePct(ngQty, totalQty)),
        }),
      },
      {
        id: "progress",
        tone: "progress",
        label: rt("entryProgress", "Tiến độ nhập"),
        value: `${enteredDays}/${dayCount}`,
        hint: missingDays
          ? rt("entryMissingDays", "Còn {{count}} ngày chưa nhập", {
              count: missingDays,
            })
          : rt("entryAllDaysDone", "Đã nhập đủ các ngày"),
      },
    ];
  }, [monthDayKeys, processLabel, rt, savedDays]);

  return (
    <section
      ref={navRootRef}
      className="s90d-report-section s90d-daily-dashboard"
      role="tabpanel"
      aria-label={processLabel}
    >
      <S90dProcessDayBar
        monthKey={monthKey}
        monthDayKeys={monthDayKeys}
        selectedDateKey={selectedDateKey}
        onChange={setSelectedDateKey}
        dayStatusByKey={dayStatusByKey}
        todayKey={todayKey}
      />

      <S90dStatStrip items={statItems} />

      <div className="s90d-daily-all-days-stack">
        {visibleBoards.map((board, index) => (
          <ProcessBoardCard
            key={board.id}
            board={board}
            process={process}
            dateKey={selectedDateKey}
            boardIndex={index + 1}
            boardCount={visibleBoards.length}
            onFieldChange={updateShiftField}
          />
        ))}
      </div>
    </section>
  );
}
