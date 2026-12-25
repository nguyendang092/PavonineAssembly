import {
  TIMESHEET_ZOOM_CSS_OK,
  TIMESHEET_ZOOM_DEFAULT_IDX,
  TIMESHEET_ZOOM_LEVELS,
} from "./PayrollMonthlyTimesheetRows";

/** Cụm − / % / + / Mặc định trên thanh công cụ bảng chấm công tháng. */
export default function PayrollMonthlyTimesheetZoomControl({
  tlPage,
  zoomIdx,
  zoom,
  onBump,
  onReset,
}) {
  if (!TIMESHEET_ZOOM_CSS_OK) return null;
  return (
    <div
      className="flex flex-wrap items-center gap-0.5 rounded-md border border-slate-300 bg-white/90 px-1 py-0.5 shadow-sm dark:border-slate-600 dark:bg-slate-800/80"
      title={tlPage(
        "monthlyTimesheetZoomHint",
        "Thu nhỏ để xem tổng quan, phóng to để đọc rõ ô từng ngày. Cỡ chữ được lưu trên trình duyệt.",
      )}
    >
      <span className="hidden pl-0.5 pr-0.5 text-[10px] font-bold text-slate-500 sm:inline dark:text-slate-400">
        {tlPage("monthlyTimesheetZoomLabel", "Cỡ lưới")}
      </span>
      <button
        type="button"
        className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-sm font-bold leading-none text-slate-700 shadow-sm hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
        onClick={() => onBump(-1)}
        disabled={zoomIdx <= 0}
        aria-label={tlPage("monthlyTimesheetZoomOut", "Thu nhỏ lưới")}
      >
        −
      </button>
      <span className="min-w-[2.75rem] select-none text-center text-[11px] font-extrabold tabular-nums text-slate-800 dark:text-slate-100">
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-sm font-bold leading-none text-slate-700 shadow-sm hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
        onClick={() => onBump(1)}
        disabled={zoomIdx >= TIMESHEET_ZOOM_LEVELS.length - 1}
        aria-label={tlPage("monthlyTimesheetZoomIn", "Phóng to lưới")}
      >
        +
      </button>
      {zoomIdx !== TIMESHEET_ZOOM_DEFAULT_IDX ? (
        <button
          type="button"
          className="ml-0.5 rounded border border-brand-200 bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-800 hover:bg-brand-100 dark:border-brand-500/50 dark:bg-brand-800/50 dark:text-brand-200 dark:hover:bg-brand-800/60"
          onClick={onReset}
        >
          {tlPage("monthlyTimesheetZoomReset", "Mặc định")}
        </button>
      ) : null}
    </div>
  );
}
