import { memo, useCallback, useMemo, useRef } from "react";
import {
  LuClock3,
  LuFileSpreadsheet,
  LuImage,
  LuPencil,
  LuUsers,
  LuX,
} from "react-icons/lu";
import {
  formatAttendanceLeaveTypeColumnForEmployee,
  getAttendanceComboBarFillForMetricKey,
  getAttendanceLeaveTypeColorCss,
  getAttendanceLeaveTypeRaw,
  isAttendanceGioVaoClockTime,
} from "@/domain/hr/gioVaoTypeOptions";
import { resolveAttendanceDisplayStt } from "@/domain/hr/seasonalStt";
import {
  buildComboStatDetailExportFileBase,
  exportComboStatDetailExcel,
  exportComboStatDetailImage,
} from "./attendanceComboStatDetailExport";
import { loadAttendanceEmployeeFormModal } from "../form/loadAttendanceEmployeeFormModal";
import {
  COMBO_LEAVE_KEYS,
  comboDeptHue,
  comboTint,
} from "./AttendanceComboDeptCard";
import { getAttendanceComboFlagsCached } from "./attendanceComboStats";
import { toast } from "@/components/ui/toast";

const PRESENT_COLOR = getAttendanceComboBarFillForMetricKey("checkedIn");
const MISSING_COLOR = "#f59e0b";
const NEUTRAL_LEAVE_COLOR = "#64748b";

/** Loại ghi nhận hiện ở cột «Loại phép» — cùng thứ tự ưu tiên, tên và màu với trang thống kê. */
const RECORD_KEYS = [...COMBO_LEAVE_KEYS, "late", "buGioCong"];

/**
 * Loại phép / ghi nhận của một nhân viên theo đúng cách trang thống kê phân loại
 * (`getAttendanceComboFlags`): tên đầy đủ + màu của ô tương ứng. Không khớp loại nào thì
 * giữ chữ gốc với màu của bảng điểm danh.
 * @returns {{ key: string, label: string, color: string } | null}
 */
function leaveInfoFor(emp, labels) {
  const raw = formatAttendanceLeaveTypeColumnForEmployee(emp);
  if (!raw) return null;
  const flags = getAttendanceComboFlagsCached(emp);
  const key = RECORD_KEYS.find((k) => flags?.[k]);
  if (key) {
    return {
      key,
      label: labels?.[key] || raw,
      color: getAttendanceComboBarFillForMetricKey(key),
    };
  }
  return {
    key: `raw:${raw}`,
    label: raw,
    color:
      getAttendanceLeaveTypeColorCss(getAttendanceLeaveTypeRaw(emp)) ||
      NEUTRAL_LEAVE_COLOR,
  };
}

/** Đếm nhanh cho hàng tóm tắt: có giờ vào, chưa chấm công, từng loại phép (theo thứ tự xuất hiện). */
function summarize(employees, labels) {
  let present = 0;
  let missing = 0;
  /** @type {Map<string, { label: string, color: string, count: number }>} */
  const leaves = new Map();
  for (const emp of employees) {
    const leave = leaveInfoFor(emp, labels);
    if (isAttendanceGioVaoClockTime(emp.gioVao)) present += 1;
    else if (!leave) missing += 1;
    if (leave) {
      const cur = leaves.get(leave.key);
      if (cur) cur.count += 1;
      else
        leaves.set(leave.key, {
          label: leave.label,
          color: leave.color,
          count: 1,
        });
    }
  }
  return { present, missing, leaves: [...leaves.values()] };
}

/**
 * Cửa sổ «Xem chi tiết» của Thống kê điểm danh theo bộ phận — cùng ngôn ngữ hình với trang thống kê:
 * đầu gradient thương hiệu, huy hiệu màu bộ phận, chip tóm tắt có chấm màu, bảng sáng có nhãn trạng thái.
 */
function AttendanceComboStatDetailPanel({
  comboStatDetailKey,
  detailMetricLabel,
  detailEmployees,
  metricLabels,
  department,
  selectedDate,
  isSeasonalAttendance,
  setComboStatDetailKey,
  tl,
  t,
  onEditEmployee,
  canEditEmployee,
}) {
  const showEditColumn = typeof onEditEmployee === "function";
  const captureRef = useRef(null);

  const summary = useMemo(
    () => summarize(detailEmployees, metricLabels),
    [detailEmployees, metricLabels],
  );
  /** Cột «Bộ phận» chỉ cần khi danh sách gồm nhiều bộ phận. */
  const showDeptColumn = useMemo(
    () => new Set(detailEmployees.map((e) => e.boPhan ?? "")).size > 1,
    [detailEmployees],
  );
  const colCount = 5 + (showDeptColumn ? 1 : 0) + (showEditColumn ? 1 : 0);

  const metricKey =
    comboStatDetailKey && comboStatDetailKey !== "total"
      ? comboStatDetailKey
      : null;
  const accent = department
    ? comboDeptHue(department)
    : metricKey
      ? getAttendanceComboBarFillForMetricKey(metricKey)
      : "var(--app-primary)";
  const title = department || detailMetricLabel;
  const metricLabel =
    department && metricKey
      ? String(detailMetricLabel ?? "")
          .split(" · ")
          .filter(
            (part) => part && part !== department && part !== selectedDate,
          )
          .join(" · ")
      : "";

  const handleExportImage = useCallback(() => {
    void exportComboStatDetailImage(
      captureRef.current,
      buildComboStatDetailExportFileBase(comboStatDetailKey),
      () =>
        toast.error(
          tl("exportImageFail", "Không thể xuất hình. Vui lòng thử lại."),
        ),
    );
  }, [comboStatDetailKey, tl]);

  const handleExportExcel = useCallback(() => {
    void exportComboStatDetailExcel({
      employees: detailEmployees,
      fileBase: buildComboStatDetailExportFileBase(comboStatDetailKey),
      tl,
      isSeasonalAttendance,
      onFail: () =>
        toast.error(
          tl("exportExcelFail", "Không thể xuất Excel. Vui lòng thử lại."),
        ),
    });
  }, [comboStatDetailKey, detailEmployees, isSeasonalAttendance, tl]);

  if (!comboStatDetailKey) return null;

  const close = () => setComboStatDetailKey(null);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="combo-stat-detail-title"
      className="asd-detail-backdrop"
      style={{ zIndex: "var(--z-modal-content, 1210)" }}
      onClick={close}
    >
      <div
        className="asd-detail"
        style={/** @type {any} */ ({ "--dept-c": accent })}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="asd-detail__head">
          <span className="asd-detail__badge" aria-hidden>
            {department ? (
              String(department).trim().charAt(0).toUpperCase()
            ) : (
              <LuUsers />
            )}
          </span>
          <div className="asd-detail__heading">
            <p className="asd-detail__eyebrow">
              {tl("comboStatDetailBadge", "Chi tiết danh sách")}
            </p>
            <h4 id="combo-stat-detail-title" className="asd-detail__title">
              {title}
            </h4>
            <div className="asd-detail__meta">
              {metricLabel ? (
                <span className="asd-detail__pill">{metricLabel}</span>
              ) : null}
              {department && selectedDate ? (
                <span className="asd-detail__pill">{selectedDate}</span>
              ) : null}
              <span className="asd-detail__pill asd-detail__pill--strong">
                {tl("peopleCount", "{{count}} người", {
                  count: detailEmployees.length ?? 0,
                })}
              </span>
            </div>
          </div>
          <div className="asd-detail__actions">
            <button
              type="button"
              onClick={handleExportImage}
              className="asd-detail__btn"
            >
              <LuImage aria-hidden />
              <span>{tl("exportImage", "Xuất hình")}</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="asd-detail__btn asd-detail__btn--primary"
            >
              <LuFileSpreadsheet aria-hidden />
              <span>{tl("exportExcel", "Xuất Excel")}</span>
            </button>
            <button
              type="button"
              onClick={close}
              className="asd-detail__close"
              aria-label={t("attendanceList.close")}
            >
              <LuX aria-hidden />
            </button>
          </div>
        </header>

        <div className="asd-detail__body">
          <div ref={captureRef} className="asd-detail__capture">
            {detailEmployees.length > 0 ? (
              <ul className="asd-detail__summary">
                <li>
                  <span
                    className="asd-tchip asd-detail__chip"
                    style={{
                      background: comboTint(PRESENT_COLOR, 16),
                      borderColor: comboTint(PRESENT_COLOR, 45),
                    }}
                  >
                    <span
                      className="asd-tchip__dot"
                      style={{ background: PRESENT_COLOR }}
                    />
                    {tl("comboDetailPresent", "Có giờ vào")}
                    <strong>{summary.present}</strong>
                  </span>
                </li>
                {summary.missing > 0 ? (
                  <li>
                    <span
                      className="asd-tchip asd-detail__chip"
                      style={{
                        background: comboTint(MISSING_COLOR, 16),
                        borderColor: comboTint(MISSING_COLOR, 45),
                      }}
                    >
                      <span
                        className="asd-tchip__dot"
                        style={{ background: MISSING_COLOR }}
                      />
                      {tl("comboDetailMissing", "Chưa chấm công")}
                      <strong>{summary.missing}</strong>
                    </span>
                  </li>
                ) : null}
                {summary.leaves.map((lv) => (
                  <li key={`${lv.label}-${lv.color}`}>
                    <span
                      className="asd-tchip asd-detail__chip"
                      style={{
                        background: comboTint(lv.color, 14),
                        borderColor: comboTint(lv.color, 40),
                      }}
                    >
                      <span
                        className="asd-tchip__dot"
                        style={{ background: lv.color }}
                      />
                      {lv.label}
                      <strong>{lv.count}</strong>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="asd-detail__table-wrap">
              <table className="asd-detail__table">
                <thead>
                  <tr>
                    <th className="asd-detail__c-stt">
                      {tl("colIndex", "STT")}
                    </th>
                    <th className="asd-detail__c-name">
                      {tl("comboDetailEmployee", "Nhân viên")}
                    </th>
                    {showDeptColumn ? (
                      <th>{tl("colDepartment", "Bộ phận")}</th>
                    ) : null}
                    <th className="asd-detail__c-mid">
                      {tl("colTimeIn", "Giờ vào")}
                    </th>
                    <th className="asd-detail__c-mid">
                      {tl("leaveTypeColumn", "Loại phép")}
                    </th>
                    <th className="asd-detail__c-mid">
                      {tl("comboStatColShift", "Ca làm việc")}
                    </th>
                    {showEditColumn ? (
                      <th className="asd-detail__c-mid">
                        {tl("comboStatEdit", "Chỉnh sửa")}
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {detailEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={colCount} className="asd-detail__empty">
                        <LuUsers aria-hidden />
                        {tl("noData", "Không có dữ liệu")}
                      </td>
                    </tr>
                  ) : (
                    detailEmployees.map((emp, idx) => {
                      const leaveInfo = leaveInfoFor(emp, metricLabels);
                      const leave = leaveInfo?.label;
                      const hasTime = isAttendanceGioVaoClockTime(emp.gioVao);
                      const leaveColor = leaveInfo?.color;
                      return (
                        <tr key={emp.id ?? `${emp.mnv}-${idx}`}>
                          <td className="asd-detail__c-stt">
                            {resolveAttendanceDisplayStt(
                              emp,
                              idx + 1,
                              isSeasonalAttendance,
                            ) ?? idx + 1}
                          </td>
                          <td className="asd-detail__c-name">
                            <span className="asd-detail__person">
                              <span className="asd-detail__name">
                                {emp.hoVaTen ?? ""}
                              </span>
                              <span className="asd-detail__code">
                                {emp.mnv ?? ""}
                              </span>
                            </span>
                          </td>
                          {showDeptColumn ? (
                            <td className="asd-detail__dept">
                              {emp.boPhan ?? ""}
                            </td>
                          ) : null}
                          <td className="asd-detail__c-mid">
                            {hasTime ? (
                              <span
                                className="asd-detail__tag"
                                style={{
                                  background: comboTint(PRESENT_COLOR, 14),
                                  color: `color-mix(in srgb, ${PRESENT_COLOR} 75%, var(--app-text))`,
                                }}
                              >
                                <LuClock3 aria-hidden />
                                {emp.gioVao}
                              </span>
                            ) : !leave ? (
                              <span
                                className="asd-detail__tag"
                                style={{
                                  background: comboTint(MISSING_COLOR, 16),
                                  color: `color-mix(in srgb, ${MISSING_COLOR} 70%, var(--app-text))`,
                                }}
                              >
                                {tl("comboDetailMissing", "Chưa chấm công")}
                              </span>
                            ) : (
                              <span className="asd-detail__none">—</span>
                            )}
                          </td>
                          <td className="asd-detail__c-mid">
                            {leave ? (
                              <span
                                className="asd-detail__tag"
                                style={{
                                  background: comboTint(leaveColor, 14),
                                  color: `color-mix(in srgb, ${leaveColor} 80%, var(--app-text))`,
                                }}
                              >
                                <span
                                  className="asd-tchip__dot"
                                  style={{ background: leaveColor }}
                                  aria-hidden
                                />
                                {leave}
                              </span>
                            ) : (
                              <span className="asd-detail__none">—</span>
                            )}
                          </td>
                          <td className="asd-detail__c-mid">
                            {emp.caLamViec ? (
                              <span className="asd-detail__shift">
                                {emp.caLamViec}
                              </span>
                            ) : (
                              <span className="asd-detail__none">—</span>
                            )}
                          </td>
                          {showEditColumn ? (
                            <td className="asd-detail__c-mid">
                              {canEditEmployee?.(emp) !== false ? (
                                <button
                                  type="button"
                                  onPointerEnter={() => {
                                    void loadAttendanceEmployeeFormModal();
                                  }}
                                  onClick={() => onEditEmployee(emp)}
                                  className="asd-detail__edit"
                                >
                                  <LuPencil aria-hidden />
                                  {tl("comboStatEdit", "Chỉnh sửa")}
                                </button>
                              ) : null}
                            </td>
                          ) : null}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(AttendanceComboStatDetailPanel);
