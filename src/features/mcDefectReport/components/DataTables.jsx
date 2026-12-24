import { memo } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/ui/Button";
import {
  buttonClass,
  cardClass,
  cx,
  inputClass,
} from "@/components/ui/uiClasses";
import { LuDownload, LuUpload } from "react-icons/lu";

/** Ô nhập — kiểu chung của app + `color-scheme` để ô ngày đúng màu ở chế độ tối. */
const MC_DEFECT_FORM_FIELD = cx(
  inputClass,
  "[color-scheme:light] dark:[color-scheme:dark]",
);

const PaginationBar = memo(function PaginationBar({
  shown,
  total,
  page,
  totalPages,
  onPrev,
  onNext,
}) {
  const { t } = useTranslation();
  const tl = (key, defaultValue, opts) =>
    t(`mcDefectReport.${key}`, { defaultValue, ...opts });

  return (
    <div className="mt-3 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
      <span>
        {tl("paginationShown", "Hiển thị {{shown}} / {{total}} dòng", {
          shown,
          total,
        })}
      </span>
      <div className="flex items-center gap-2">
        <Button size="sm" disabled={page <= 1} onClick={onPrev}>
          {tl("prev", "Trước")}
        </Button>
        <span>
          {tl("pageOf", "Trang {{page}}/{{totalPages}}", { page, totalPages })}
        </span>
        <Button size="sm" disabled={page >= totalPages} onClick={onNext}>
          {tl("next", "Sau")}
        </Button>
      </div>
    </div>
  );
});

export const MCDefectReportEntrySection = memo(
  function MCDefectReportEntrySection({
    saving,
    form,
    editingRecord,
    handleChange,
    handleSubmit,
    onCancelEdit,
    onDownloadTemplate,
    onImportExcel,
    rawRowsPaged,
    filteredRows,
    currentRawPage,
    totalRawPages,
    rowsPerPage,
    onPrevRawPage,
    onNextRawPage,
    onEdit,
    onDelete,
  }) {
    const isEditing = Boolean(editingRecord);
    const { t } = useTranslation();
    const tl = (key, defaultValue, opts) =>
      t(`mcDefectReport.${key}`, { defaultValue, ...opts });

    return (
      <section
        className={cx(cardClass, "p-4 text-slate-900 dark:text-slate-100")}
      >
        <h3 className="mb-3 text-sm font-bold text-slate-800 dark:text-slate-100">
          {tl("entryTitle", "Nhập liệu + Import Excel (3-6 cột)")}
        </h3>
        <div className="space-y-5">
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-3 dark:border-slate-600 dark:bg-slate-800/40">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {tl("templateHint", "Tải template Excel để import dữ liệu.")}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  icon={LuDownload}
                  onClick={onDownloadTemplate}
                >
                  {tl("downloadTemplate", "Tải template")}
                </Button>
                <label
                  className={buttonClass({
                    variant: "primary",
                    size: "sm",
                    className: "cursor-pointer",
                  })}
                >
                  <LuUpload aria-hidden />
                  {saving
                    ? tl("processing", "Đang xử lý...")
                    : tl("importExcel", "Import Excel")}
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    disabled={saving}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      void onImportExcel(file);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
          {isEditing ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
              {tl(
                "editingHint",
                "Đang sửa bản ghi — chỉnh các ô bên dưới rồi bấm «Cập nhật». Đổi ngày / NV / BP / loại lỗi sẽ thay bản ghi cũ bằng bản ghi mới (không nhân đôi).",
              )}
            </p>
          ) : null}
          <form
            onSubmit={handleSubmit}
            className={`grid grid-cols-1 gap-3 rounded-xl border p-4 md:grid-cols-6 ${
              isEditing
                ? "border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30"
                : "border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/40"
            }`}
          >
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {tl("date", "Ngày")}
              </span>
              <input
                type="date"
                value={form.date}
                onChange={(e) => handleChange("date", e.target.value)}
                className={MC_DEFECT_FORM_FIELD}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {tl("employee", "Nhân viên")}
              </span>
              <input
                type="text"
                value={form.employee}
                onChange={(e) => handleChange("employee", e.target.value)}
                placeholder={tl("employeePlaceholder", "Nhập tên nhân viên")}
                className={MC_DEFECT_FORM_FIELD}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {tl("department", "Bộ phận")}
              </span>
              <input
                type="text"
                value={form.department}
                onChange={(e) => handleChange("department", e.target.value)}
                className={MC_DEFECT_FORM_FIELD}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {tl("errorType", "Loại lỗi")}
              </span>
              <input
                type="text"
                value={form.errorType}
                onChange={(e) => handleChange("errorType", e.target.value)}
                className={MC_DEFECT_FORM_FIELD}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {tl("errorCount", "Số lỗi")}
              </span>
              <input
                type="number"
                min="0"
                value={form.errorCount}
                onChange={(e) => handleChange("errorCount", e.target.value)}
                placeholder="0"
                className={MC_DEFECT_FORM_FIELD}
              />
            </label>
            <div className="flex flex-col gap-1">
              <span
                className="text-xs font-semibold text-slate-600 opacity-0 dark:text-slate-300"
                aria-hidden
              >
                {tl("actions", "Thao tác")}
              </span>
              <div className="flex h-10 items-stretch gap-2">
                <Button
                  type="submit"
                  variant="primary"
                  loading={saving}
                  className="flex-1"
                >
                  {saving
                    ? tl("saving", "Đang lưu...")
                    : isEditing
                      ? tl("updateRecord", "Cập nhật")
                      : tl("addRecord", "Thêm bản ghi")}
                </Button>
                {isEditing ? (
                  <Button onClick={onCancelEdit} disabled={saving}>
                    {tl("cancelEdit", "Hủy sửa")}
                  </Button>
                ) : null}
              </div>
            </div>
            <label className="md:col-span-6">
              <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {tl("note", "Ghi chú")}
              </span>
              <input
                type="text"
                value={form.note}
                onChange={(e) => handleChange("note", e.target.value)}
                placeholder={tl(
                  "notePlaceholder",
                  "Ghi chú xử lý / hành động khắc phục",
                )}
                className={MC_DEFECT_FORM_FIELD}
              />
            </label>
          </form>
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="min-w-full text-sm text-slate-900 dark:text-slate-100">
              <thead className="bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                <tr>
                  <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                    {tl("index", "STT")}
                  </th>
                  <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                    {tl("date", "Ngày")}
                  </th>
                  <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                    {tl("employee", "Nhân viên")}
                  </th>
                  <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                    {tl("department", "Bộ phận")}
                  </th>
                  <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                    {tl("errorType", "Loại lỗi")}
                  </th>
                  <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                    {tl("errorCount", "Số lỗi")}
                  </th>
                  <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                    Note
                  </th>
                  <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                    {tl("actions", "Hành động")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rawRowsPaged.map((row, idx) => {
                  const rowIsEditing =
                    editingRecord?.date === row.date &&
                    editingRecord?.recordKey === row.recordKey;
                  return (
                    <tr
                      key={row.id}
                      className={`border-t border-slate-200 dark:border-slate-700 ${
                        rowIsEditing
                          ? "bg-amber-50/90 dark:bg-amber-950/25"
                          : ""
                      }`}
                    >
                      <td className="px-3 py-2 text-center text-slate-900 dark:text-slate-100">
                        {(currentRawPage - 1) * rowsPerPage + idx + 1}
                      </td>
                      <td className="px-3 py-2 text-center text-slate-900 dark:text-slate-100">
                        {row.date}
                      </td>
                      <td className="px-3 py-2 text-center text-slate-900 dark:text-slate-100">
                        {row.employee}
                      </td>
                      <td className="px-3 py-2 text-center text-slate-900 dark:text-slate-100">
                        {row.department}
                      </td>
                      <td className="px-3 py-2 text-center text-slate-900 dark:text-slate-100">
                        {row.errorType}
                      </td>
                      <td className="px-3 py-2 text-center font-semibold text-slate-900 dark:text-slate-100">
                        {row.errorCount}
                      </td>
                      <td className="px-3 py-2 text-center text-slate-900 dark:text-slate-100">
                        {row.note || "-"}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(row)}
                            disabled={saving}
                            className={buttonClass({ size: "sm" })}
                          >
                            {tl("edit", "Sửa")}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onDelete({
                                date: row.date,
                                recordKey: row.recordKey,
                              })
                            }
                            disabled={saving}
                            className={buttonClass({
                              variant: "dangerSoft",
                              size: "sm",
                            })}
                          >
                            {tl("delete", "Xóa")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar
            shown={rawRowsPaged.length}
            total={filteredRows.length}
            page={currentRawPage}
            totalPages={totalRawPages}
            onPrev={() => onPrevRawPage()}
            onNext={() => onNextRawPage()}
          />
        </div>
      </section>
    );
  },
);

export const MCDefectReportPivotSection = memo(
  function MCDefectReportPivotSection({
    detailRowsPaged,
    detailRows,
    currentDetailPage,
    totalDetailPages,
    rowsPerPage,
    onPrevDetailPage,
    onNextDetailPage,
  }) {
    const { t } = useTranslation();
    const tl = (key, defaultValue, opts) =>
      t(`mcDefectReport.${key}`, { defaultValue, ...opts });

    return (
      <section
        className={cx(cardClass, "p-4 text-slate-900 dark:text-slate-100")}
      >
        <h3 className="mb-3 text-sm font-bold text-slate-800 dark:text-slate-100">
          {tl("pivotTitle", "Bảng chi tiết tổng hợp (Pivot)")}
        </h3>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm text-slate-900 dark:text-slate-100">
            <thead className="bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100">
              <tr>
                <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                  {tl("index", "STT")}
                </th>
                <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                  {tl("employee", "Nhân viên")}
                </th>
                <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                  {tl("department", "Bộ phận")}
                </th>
                <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                  {tl("totalErrors", "Tổng lỗi")}
                </th>
                <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                  {tl("latestErrorDate", "Ngày lỗi gần nhất")}
                </th>
                <th className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">
                  {tl("note", "Ghi chú")}
                </th>
              </tr>
            </thead>
            <tbody>
              {detailRowsPaged.map((row, idx) => (
                <tr
                  key={`${row.employee}-${row.department}`}
                  className="border-t border-slate-200 dark:border-slate-700"
                >
                  <td className="px-3 py-2 text-center text-slate-900 dark:text-slate-100">
                    {(currentDetailPage - 1) * rowsPerPage + idx + 1}
                  </td>
                  <td className="px-3 py-2 text-center font-semibold text-slate-900 dark:text-slate-100">
                    {row.employee}
                  </td>
                  <td className="px-3 py-2 text-center text-slate-900 dark:text-slate-100">
                    {row.department}
                  </td>
                  <td className="px-3 py-2 text-center font-bold text-slate-900 dark:text-slate-100">
                    {row.totalError}
                  </td>
                  <td className="px-3 py-2 text-center text-slate-900 dark:text-slate-100">
                    {row.latestDate}
                  </td>
                  <td className="px-3 py-2 text-center text-slate-900 dark:text-slate-100">
                    {row.note || "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar
          shown={detailRowsPaged.length}
          total={detailRows.length}
          page={currentDetailPage}
          totalPages={totalDetailPages}
          onPrev={onPrevDetailPage}
          onNext={onNextDetailPage}
        />
      </section>
    );
  },
);
