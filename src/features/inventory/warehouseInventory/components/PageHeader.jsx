import { useEffect, useState } from "react";
import { downloadWarehouseInventoryTemplate } from "../lib/downloadWarehouseInventoryTemplate";
import { useToastWhen } from "@/hooks/useToastWhen";
import { LuDownload, LuRefreshCw, LuTrash2, LuUpload } from "react-icons/lu";
import {
  buttonClass,
  cx,
  fieldClass,
  pageTitleClass,
} from "@/components/ui/uiClasses";
import EmptyState from "@/components/ui/EmptyState";

export default function PageHeader({
  tl,
  rows,
  loading,
  isRevalidatingCloud,
  onRefreshCloud,
  error,
  handleFile,
  monthTableOptions = [],
  monthFilter = "",
  deleteMonth,
}) {
  const [deleteMonthKey, setDeleteMonthKey] = useState(monthFilter);
  useToastWhen(error);

  useEffect(() => {
    if (monthFilter) {
      setDeleteMonthKey(monthFilter);
      return;
    }
    setDeleteMonthKey((cur) =>
      monthTableOptions.some((m) => m.value === cur) ? cur : "",
    );
  }, [monthFilter, monthTableOptions]);

  return (
    <>
      <header className="dashboard-no-print wah-inv-page-header">
        <div className="wah-inv-page-header__copy">
          <h1 className={pageTitleClass}>
            {tl("pageTitle", "Báo cáo kiểm kê")}
          </h1>
        </div>
        <div className="wah-inv-header-tools">
          <div className="wah-inv-header-tools__file">
            <label className="wah-inv-btn wah-inv-btn--primary">
              <LuUpload aria-hidden />
              {tl("uploadBtn", "Upload Excel")}
              <input
                type="file"
                accept=".xlsx,.xls"
                hidden
                onChange={handleFile}
                disabled={loading && rows.length === 0}
              />
            </label>
            <button
              type="button"
              onClick={downloadWarehouseInventoryTemplate}
              className={buttonClass()}
            >
              <LuDownload aria-hidden />
              {tl("downloadTemplate", "Tải template")}
            </button>
            <button
              type="button"
              onClick={onRefreshCloud}
              disabled={loading && rows.length === 0}
              aria-busy={isRevalidatingCloud}
              className={buttonClass()}
            >
              <LuRefreshCw
                className={isRevalidatingCloud ? "is-spinning" : ""}
                aria-hidden
              />
              {isRevalidatingCloud
                ? tl("refreshingCloud", "Đang tải…")
                : tl("refreshCloud", "Làm mới")}
            </button>
          </div>
          {rows.length > 0 ? (
            <div className="wah-inv-month-del">
              <select
                className={cx(
                  "wah-inv-month-del__select",
                  fieldClass({ size: "sm", inline: true }),
                )}
                value={deleteMonthKey}
                onChange={(ev) => setDeleteMonthKey(ev.target.value)}
                aria-label={tl("deleteMonthPick", "Chọn tháng")}
              >
                <option value="">{tl("deleteMonthPick", "Chọn tháng")}</option>
                {monthTableOptions.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => deleteMonth(deleteMonthKey)}
                disabled={!deleteMonthKey || loading}
                className="wah-inv-month-del__btn"
              >
                <LuTrash2 aria-hidden />
                {tl("deleteMonthBtn", "Xóa tháng")}
              </button>
            </div>
          ) : null}
        </div>
      </header>

      {loading && rows.length === 0 ? (
        <p className="dashboard-no-print wah-inv-status">
          {tl("loading", "Đang đọc…")}
        </p>
      ) : null}

      {rows.length === 0 && !loading ? (
        <EmptyState
          className="dashboard-no-print"
          title={tl("emptyTitle", "Chưa có dữ liệu")}
          hint={tl(
            "emptyHint",
            "Bấm «Upload Excel» để tải báo cáo, hoặc «Tải template» để lấy file mẫu.",
          )}
        />
      ) : null}
    </>
  );
}
