import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { db, ref, get, update } from "@/services/firebase";
import { canManageAttendanceOffHolidayDays } from "@/config/authRoles";
import { mergeAttendanceDayMeta } from "@/domain/hr/dayMeta";
import { fetchOffAndHolidayDateKeysInMonth } from "@/features/attendance/attendanceMonthOffDays";
import Button from "@/components/ui/Button";
import ModalHeader from "@/components/ui/ModalHeader";
import {
  buttonClass,
  cx,
  fieldClass,
  modalBackdropClass,
  modalFooterClass,
  modalPanelClass,
} from "@/components/ui/uiClasses";
import { LuCalendarX2 } from "react-icons/lu";

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

function sortDraftEntries(arr) {
  return [...arr]
    .filter((e) => e && DATE_KEY.test(e.key))
    .sort((a, b) => a.key.localeCompare(b.key));
}

/**
 * Admin/HR: đánh dấu nhiều ngày off / lễ / nghỉ bù (Firebase `{attendanceRootPath}/{YYYY-MM-DD}/_meta`).
 * Gộp meta để không ghi đè `earlyOtPaperwork`.
 */
export default function AttendanceOffDaysModal({
  open,
  onClose,
  selectedDate,
  user,
  userRole,
  tl,
  onSaved,
  onAlert,
  attendanceRootPath = "attendance",
  /** Mở từ modal cha (lưới tháng): portal + nền mờ mạnh hơn. */
  elevatedOverlay = false,
}) {
  const canManage = canManageAttendanceOffHolidayDays(user, userRole);
  const [draft, setDraft] = useState([]);
  const [snapshot, setSnapshot] = useState([]);
  const [pick, setPick] = useState("");
  const [addKind, setAddKind] = useState("off");
  const [busy, setBusy] = useState(false);
  const [listLoading, setListLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (!canManage) {
      onClose();
    }
  }, [open, canManage, onClose]);

  useEffect(() => {
    if (!open || !canManage) return;
    if (!selectedDate || !DATE_KEY.test(selectedDate)) {
      setDraft([]);
      setSnapshot([]);
      setPick("");
      return;
    }
    let cancelled = false;
    setListLoading(true);
    (async () => {
      try {
        const { off, holiday, compensatory } =
          await fetchOffAndHolidayDateKeysInMonth(
            selectedDate,
            attendanceRootPath,
          );
        if (!cancelled) {
          const entries = [
            ...off.map((k) => ({ key: k, kind: "off" })),
            ...holiday.map((k) => ({ key: k, kind: "holiday" })),
            ...compensatory.map((k) => ({ key: k, kind: "compensatory" })),
          ];
          const sorted = sortDraftEntries(entries);
          setDraft(sorted);
          setSnapshot(sorted);
        }
      } catch (err) {
        console.error(
          "AttendanceOffDaysModal load month off/holiday days:",
          err,
        );
        if (!cancelled) {
          setDraft([]);
          setSnapshot([]);
        }
      } finally {
        if (!cancelled) setListLoading(false);
      }
    })();
    setPick("");
    return () => {
      cancelled = true;
    };
  }, [open, canManage, selectedDate, attendanceRootPath]);

  const addOrUpdateDate = useCallback((d, kind) => {
    if (!d || !DATE_KEY.test(d)) return;
    if (kind !== "off" && kind !== "holiday" && kind !== "compensatory") return;
    setDraft((prev) => {
      const without = prev.filter((x) => x.key !== d);
      return sortDraftEntries([...without, { key: d, kind }]);
    });
  }, []);

  const removeDate = useCallback((d) => {
    setDraft((prev) => prev.filter((x) => x.key !== d));
  }, []);

  const handleSave = useCallback(async () => {
    if (!user || !canManage) return;
    setBusy(true);
    try {
      const want = new Map(draft.map((e) => [e.key, e.kind]));
      const had = new Map(snapshot.map((e) => [e.key, e.kind]));
      const allKeys = new Set([...want.keys(), ...had.keys()]);
      const updates = {};
      const affectedDateKeys = [];
      for (const d of allKeys) {
        const w = want.get(d);
        const h = had.get(d);
        if (w === h) continue;
        affectedDateKeys.push(d);
        const snap = await get(ref(db, `${attendanceRootPath}/${d}/_meta`));
        let merged;
        if (!w) {
          merged = mergeAttendanceDayMeta(snap.val(), {
            isOffDay: false,
            isHolidayDay: false,
            isCompensatoryDay: false,
          });
        } else if (w === "off") {
          merged = mergeAttendanceDayMeta(snap.val(), {
            isOffDay: true,
            isHolidayDay: false,
            isCompensatoryDay: false,
          });
        } else if (w === "holiday") {
          merged = mergeAttendanceDayMeta(snap.val(), {
            isOffDay: false,
            isHolidayDay: true,
            isCompensatoryDay: false,
          });
        } else {
          merged = mergeAttendanceDayMeta(snap.val(), {
            isOffDay: false,
            isHolidayDay: false,
            isCompensatoryDay: true,
          });
        }
        updates[`${attendanceRootPath}/${d}/_meta`] = merged;
      }
      if (Object.keys(updates).length > 0) {
        await update(ref(db), updates);
      }
      onAlert?.({
        show: true,
        type: "success",
        message: tl(
          "dayOffMultiSaveSuccess",
          "Đã lưu ngày off / lễ / nghỉ bù lên Firebase.",
        ),
      });
      onClose();
      onSaved?.(affectedDateKeys);
    } catch (err) {
      console.error("AttendanceOffDaysModal save:", err);
    } finally {
      setBusy(false);
    }
  }, [
    user,
    canManage,
    draft,
    snapshot,
    onClose,
    onSaved,
    onAlert,
    attendanceRootPath,
    tl,
  ]);

  if (!open || !canManage) return null;

  const modal = (
    <div
      className={
        elevatedOverlay
          ? cx(modalBackdropClass, "overflow-hidden overscroll-none")
          : modalBackdropClass
      }
      style={{
        zIndex: elevatedOverlay
          ? "calc(var(--z-modal-backdrop, 1200) + 80)"
          : "var(--z-modal-backdrop, 1200)",
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="off-days-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cx(modalPanelClass, "max-w-md")}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          emphasis="solid"
          title={tl(
            "dayOffMultiModalTitle",
            "Chọn nhiều ngày off / lễ / nghỉ bù",
          )}
          titleId="off-days-modal-title"
          icon={LuCalendarX2}
          onClose={busy ? undefined : onClose}
        />
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <p className="mb-3 text-xs text-slate-600 dark:text-slate-400">
            {tl(
              "dayOffMultiModalHint",
              "Chọn loại ngày (off, lễ hoặc nghỉ bù), thêm ngày vào danh sách rồi Lưu. Off → OFF; lễ → HOLIDAY; nghỉ bù → NB (công/lương như ngày off).",
            )}
          </p>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <select
              value={addKind}
              onChange={(e) => setAddKind(e.target.value)}
              className={fieldClass({
                size: "sm",
                inline: true,
                className: "shrink-0",
              })}
              aria-label={tl("dayOffMultiKindLabel", "Loại ngày")}
            >
              <option value="off">{tl("dayKindOff", "Ngày off")}</option>
              <option value="holiday">{tl("dayKindHoliday", "Ngày lễ")}</option>
              <option value="compensatory">
                {tl("dayKindCompensatory", "Nghỉ bù")}
              </option>
            </select>
            <input
              type="date"
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              className={fieldClass({
                size: "sm",
                inline: true,
                className: "min-w-[10rem] flex-1",
              })}
            />
            <button
              type="button"
              onClick={() => {
                addOrUpdateDate(pick, addKind);
                setPick("");
              }}
              disabled={!pick || !DATE_KEY.test(pick)}
              className={buttonClass({
                variant: "primary",
                size: "sm",
                className: "shrink-0",
              })}
            >
              {tl("dayOffMultiAddDate", "Thêm")}
            </button>
          </div>
          {selectedDate && DATE_KEY.test(selectedDate) ? (
            <button
              type="button"
              onClick={() => addOrUpdateDate(selectedDate, addKind)}
              disabled={listLoading}
              className={buttonClass({
                size: "sm",
                block: true,
                className: "mb-3",
              })}
            >
              {tl("dayOffMultiAddCurrent", "Thêm ngày đang xem ({{date}})", {
                date: selectedDate,
              })}
            </button>
          ) : null}
          <div
            className={`mb-3 min-h-[3rem] rounded-lg p-2 ${
              listLoading
                ? "flex items-center justify-center"
                : "border border-slate-200/80 bg-slate-50/80 dark:border-slate-700/80 dark:bg-slate-800/60"
            }`}
          >
            {listLoading ? (
              <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                {tl(
                  "dayOffMultiLoadingList",
                  "Đang tải các ngày off / lễ / nghỉ bù trong tháng…",
                )}
              </p>
            ) : draft.length === 0 ? (
              <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                {tl(
                  "dayOffMultiEmpty",
                  "Chưa có ngày nào — chọn loại, thêm bằng lịch hoặc nút trên.",
                )}
              </p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {draft.map(({ key, kind }) => (
                  <li
                    key={key}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                      kind === "holiday"
                        ? "bg-amber-100 text-amber-950 dark:bg-amber-900/40 dark:text-amber-100"
                        : kind === "compensatory"
                          ? "bg-teal-100 text-teal-950 dark:bg-teal-900/45 dark:text-teal-50"
                          : "bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-100"
                    }`}
                  >
                    <span>{key}</span>
                    <span className="rounded bg-white/70 px-1 text-[10px] uppercase dark:bg-black/30">
                      {kind === "holiday"
                        ? tl("dayKindHolidayBadge", "Lễ")
                        : kind === "compensatory"
                          ? tl("dayKindCompensatoryBadge", "NB")
                          : tl("dayKindOffBadge", "OFF")}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeDate(key)}
                      className="rounded-full px-1 text-brand-600 hover:bg-brand-200/80 dark:text-brand-200 dark:hover:bg-brand-700"
                      aria-label={tl("dayOffMultiRemove", "Bỏ ngày")}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className={modalFooterClass}>
          <Button onClick={onClose} disabled={busy}>
            {tl("dayOffMultiCancel", "Hủy")}
          </Button>
          <Button
            variant="primary"
            onClick={() => void handleSave()}
            loading={busy}
            disabled={listLoading}
          >
            {busy
              ? tl("dayOffMultiSaving", "Đang lưu…")
              : tl("dayOffMultiSave", "Lưu")}
          </Button>
        </div>
      </div>
    </div>
  );

  if (elevatedOverlay) {
    return createPortal(modal, document.body);
  }

  return modal;
}
