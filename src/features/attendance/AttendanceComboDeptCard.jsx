import React, { memo } from "react";
import { LuArrowUpRight, LuCircleCheck } from "react-icons/lu";
import { getAttendanceComboBarFillForMetricKey } from "./attendanceGioVaoTypeOptions";
import { formatComboShare } from "./AttendanceComboDeptBoard";

/** Loại nghỉ: chiếm chỗ trong thanh cơ cấu (người không có mặt). */
export const COMBO_LEAVE_KEYS = [
  "annualLeave",
  "halfAnnualLeave",
  "sickLeave",
  "maternity",
  "weddingLeave",
  "funeralLeave",
  "recuperationLeave",
  "unpaidLeave",
  "noPermit",
  "laborAccident",
  "resignedLeave",
];
const LEAVE_SET = new Set(COMBO_LEAVE_KEYS);

export function isComboLeaveKey(key) {
  return LEAVE_SET.has(key);
}

/** Màu nhận diện bộ phận: cố định theo tên (đổi thứ tự sắp xếp không đổi màu). Tránh đỏ/hổ phách của trạng thái. */
const DEPT_HUES = ["#2563eb", "#7c3aed", "#db2777", "#0891b2", "#0d9488", "#ea580c", "#4f46e5", "#c026d3"];

export function comboDeptHue(name) {
  const str = String(name ?? "");
  let h = 0;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return DEPT_HUES[h % DEPT_HUES.length];
}

export function comboTint(color, pct) {
  return `color-mix(in srgb, ${color} ${pct}%, var(--app-surface))`;
}

/**
 * Card một bộ phận: đầu card (STT, tên, tổng NV, xem chi tiết), thanh cơ cấu
 * (chấm công + từng loại nghỉ + còn lại), chip từng loại có số, biểu đồ cột có số trên đầu.
 */
function AttendanceComboDeptCard({ row, rank, metricKeys, labelFor, presenceLabel, tl, onOpen }) {
  const total = row.total ?? 0;
  const present = row.checkedIn ?? 0;
  const active = metricKeys.filter((k) => (row[k] ?? 0) > 0);
  const leaveActive = active.filter(isComboLeaveKey);
  const leaveSum = leaveActive.reduce((n, k) => n + row[k], 0);
  const unknown = Math.max(0, total - present - leaveSum);
  const maxBar = Math.max(1, ...active.map((k) => row[k]));
  const segPct = (n) => (total > 0 ? (n / total) * 100 : 0);

  return (
    <article className="asd-dcard" style={{ "--dept-c": comboDeptHue(row.department) }}>
      <header className="asd-dcard__head">
        <span className="asd-dcard__rank" aria-hidden={rank == null}>
          {rank ?? String(row.department ?? "?").trim().charAt(0).toUpperCase()}
        </span>
        <h4 className="asd-dcard__name" title={row.department}>
          {row.department}
        </h4>
        <span className="asd-dcard__total">
          {tl("comboCardStaff", "{{count}} nhân viên", { count: total })}
        </span>
        <button
          type="button"
          className="asd-dcard__open"
          onClick={() => onOpen(row.department, "total")}
          disabled={!total}
        >
          {tl("comboDeptAttendanceDetail", "Xem chi tiết")}
          <LuArrowUpRight aria-hidden />
        </button>
      </header>

      <div className="asd-dcard__presence">
        <button
          type="button"
          className="asd-dcard__figure"
          onClick={() => onOpen(row.department, "checkedIn")}
          disabled={!present}
        >
          <strong>{present}</strong>
          <span>/ {total}</span>
          <em>{presenceLabel}</em>
        </button>
        <span className="asd-dcard__rate">{formatComboShare(present, total)}</span>
      </div>
      <div
        className="asd-stack"
        role="img"
        aria-label={`${presenceLabel} ${present}/${total}${leaveActive
          .map((k) => `, ${labelFor(k)} ${row[k]}`)
          .join("")}`}
      >
        {present > 0 ? (
          <span
            style={{ width: `${segPct(present)}%`, background: getAttendanceComboBarFillForMetricKey("checkedIn") }}
            title={`${presenceLabel}: ${present}`}
          />
        ) : null}
        {leaveActive.map((k) => (
          <span
            key={k}
            style={{ width: `${segPct(row[k])}%`, background: getAttendanceComboBarFillForMetricKey(k) }}
            title={`${labelFor(k)}: ${row[k]}`}
          />
        ))}
        {unknown > 0 ? (
          <span
            className="asd-stack__rest"
            style={{ width: `${segPct(unknown)}%` }}
            title={`${tl("comboCardNoRecord", "Chưa chấm công, chưa có lý do")}: ${unknown}`}
          />
        ) : null}
      </div>
      {unknown > 0 ? (
        <p className="asd-dcard__note">
          {tl("comboCardUnknown", "{{count}} người chưa chấm công, chưa có lý do", {
            count: unknown,
          })}
        </p>
      ) : null}

      {active.length > 0 ? (
        <>
          <ul className="asd-dcard__chips">
            {active.map((k) => {
              const color = getAttendanceComboBarFillForMetricKey(k);
              return (
                <li key={k}>
                  <button
                    type="button"
                    className="asd-tchip"
                    style={{ background: comboTint(color, 16), borderColor: comboTint(color, 45) }}
                    onClick={() => onOpen(row.department, k)}
                  >
                    <span className="asd-tchip__dot" style={{ background: color }} aria-hidden />
                    {labelFor(k)}
                    <strong>{row[k]}</strong>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="asd-cols" aria-hidden>
            {active.map((k) => {
              const n = row[k];
              const color = getAttendanceComboBarFillForMetricKey(k);
              return (
                <button
                  key={k}
                  type="button"
                  tabIndex={-1}
                  className="asd-cols__col"
                  onClick={() => onOpen(row.department, k)}
                  title={`${labelFor(k)}: ${n} (${formatComboShare(n, total)})`}
                >
                  <span className="asd-cols__value">{n}</span>
                  <span
                    className="asd-cols__bar"
                    style={{ height: `${Math.max(6, (n / maxBar) * 100)}%`, "--bar-c": color }}
                  />
                </button>
              );
            })}
          </div>
        </>
      ) : unknown > 0 ? null : (
        <p className="asd-dcard__ok">
          <LuCircleCheck aria-hidden />
          {tl("comboCardAllGood", "Không có ai nghỉ hay ghi nhận bất thường")}
        </p>
      )}
    </article>
  );
}

export default memo(AttendanceComboDeptCard);
