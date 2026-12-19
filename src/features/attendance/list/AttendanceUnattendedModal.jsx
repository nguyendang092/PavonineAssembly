import { memo, useEffect } from "react";
import Button from "@/components/ui/Button";
import ModalHeader from "@/components/ui/ModalHeader";
import {
  cx,
  modalBackdropClass,
  modalFooterClass,
  modalPanel,
} from "@/components/ui/uiClasses";
import { LuUserX } from "react-icons/lu";

function AttendanceUnattendedModal({
  showUnattendedPopup,
  unattendedEmployees,
  closeUnattendedPopup,
  unattendedSuppressSessionCheckbox,
  setUnattendedSuppressSessionCheckbox,
  setShowOnlyUnattendedFilter,
  selectedDate,
  displayLocale,
  tl,
  t,
}) {
  const isOpen = showUnattendedPopup && unattendedEmployees.length > 0;

  useEffect(() => {
    if (!isOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className={modalBackdropClass}
      style={{ zIndex: "var(--z-modal-backdrop, 1200)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="unattended-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeUnattendedPopup();
      }}
    >
      <div
        className={modalPanel("max-h-[min(90vh,640px)] max-w-4xl")}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          title={tl("unattendedTitle", "Nhân viên chưa điểm danh")}
          titleId="unattended-modal-title"
          subtitle={new Date(selectedDate).toLocaleDateString(displayLocale)}
          icon={LuUserX}
          tone="violet"
          onClose={closeUnattendedPopup}
        />

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <p className="mb-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {tl(
              "unattendedSummary",
              "Hiện có {{count}} nhân viên chưa có thời gian vào trong ngày {{date}}.",
              {
                count: unattendedEmployees.length,
                date: new Date(selectedDate).toLocaleDateString(displayLocale),
              },
            )}
          </p>

          <div className="max-h-[min(48vh,380px)] overflow-auto rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950">
            <table className="w-full min-w-[30rem] border-collapse text-sm">
              <thead className="sticky top-0 z-[1] bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-200">
                <tr>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold">
                    {tl("colIndex", "STT")}
                  </th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold">
                    {tl("colCode", "MNV")}
                  </th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold">
                    {tl("colName", "Họ và tên")}
                  </th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold">
                    {tl("colDepartment", "Bộ phận")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {unattendedEmployees.map((emp, idx) => (
                  <tr
                    key={emp.id}
                    className={`border-t border-slate-100 transition-colors hover:bg-violet-50 dark:border-slate-800 dark:hover:bg-violet-500/10 ${
                      idx % 2 === 0
                        ? "bg-white dark:bg-slate-950"
                        : "bg-slate-50/60 dark:bg-slate-900/60"
                    }`}
                  >
                    <td className="px-3 py-2.5 font-medium tabular-nums text-slate-500 dark:text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-indigo-700 dark:text-violet-300">
                      {emp.mnv || "--"}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-700 dark:text-slate-200">
                      {emp.hoVaTen || "--"}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                      {emp.boPhan || "--"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <footer className={cx(modalFooterClass, "justify-between gap-x-3")}>
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left">
            <input
              type="checkbox"
              checked={unattendedSuppressSessionCheckbox}
              onChange={() => setUnattendedSuppressSessionCheckbox((v) => !v)}
              className="h-[18px] w-[18px] shrink-0 rounded border-violet-300 text-violet-600 focus:ring-2 focus:ring-violet-300/60 dark:border-violet-600 dark:text-violet-400"
            />
            <span className="min-w-0 text-[11px] font-medium leading-snug text-slate-600 dark:text-slate-400">
              {tl(
                "unattendedSuppressSession",
                "Không tự hiển thị lại hộp thoại này trong phiên đăng nhập hiện tại",
              )}
            </span>
          </label>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            <Button onClick={closeUnattendedPopup}>
              {t("attendanceList.close")}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setShowOnlyUnattendedFilter(true);
                closeUnattendedPopup();
              }}
            >
              {t("attendanceList.quickFilter")}
            </Button>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default memo(AttendanceUnattendedModal);
