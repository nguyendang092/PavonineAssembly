import React, { memo, useCallback, useMemo, useState } from "react";
import { LuArrowDown, LuArrowUp, LuArrowUpDown } from "react-icons/lu";
import { getAttendanceComboBarFillForMetricKey } from "./attendanceGioVaoTypeOptions";

export function formatComboShare(n, total) {
  if (!total) return "0%";
  const rounded = Math.round((n / total) * 1000) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

export function comboPresenceRate(row) {
  return row.total > 0 ? (row.checkedIn ?? 0) / row.total : 0;
}

/**
 * Nền ô: một màu thương hiệu, đậm theo tỷ lệ trên tổng NV bộ phận (thang tuần tự một sắc).
 * Màu loại nghỉ chỉ còn ở ô vuông nhỏ cạnh tiêu đề cột để nhận diện.
 */
function cellTint(n, total) {
  if (!n || !total) return undefined;
  const share = n / total;
  return Math.round(8 + Math.min(1, share / 0.25) * 26);
}

/**
 * Vòng bấm tiêu đề cột: cột chữ tăng dần trước, cột số giảm dần trước
 * (riêng «Chấm công» tăng dần trước: bộ phận thiếu người lên đầu); lần hai đảo chiều,
 * lần ba về thứ tự mặc định (STT / thứ tự dữ liệu).
 */
export function nextSort(prev, key, firstDir) {
  if (!prev || prev.key !== key) return { key, dir: firstDir };
  if (prev.dir === firstDir) return { key, dir: firstDir === "asc" ? "desc" : "asc" };
  return null;
}

export function sortRows(rows, sort) {
  if (!sort) return rows;
  const factor = sort.dir === "asc" ? 1 : -1;
  const valueOf =
    sort.key === "department"
      ? null
      : sort.key === "presence"
        ? comboPresenceRate
        : sort.key === "total"
          ? (row) => row.total ?? 0
          : (row) => row[sort.key] ?? 0;
  return [...rows].sort((a, b) => {
    if (!valueOf) {
      return factor * String(a.department).localeCompare(String(b.department), "vi");
    }
    const diff = valueOf(a) - valueOf(b);
    return diff !== 0 ? factor * diff : 0;
  });
}

function SortHeader({ label, sortKey, sort, onSort, align = "right", firstDir, className, swatch }) {
  const active = sort?.key === sortKey;
  const Icon = !active ? LuArrowUpDown : sort.dir === "asc" ? LuArrowUp : LuArrowDown;
  return (
    <th
      scope="col"
      className={className}
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
    >
      <button
        type="button"
        className={`asd-sort${align === "right" ? " asd-sort--right" : ""}${active ? " is-active" : ""}`}
        onClick={() => onSort(sortKey, firstDir)}
      >
        {align === "right" ? <Icon className="asd-sort__icon" aria-hidden /> : null}
        {swatch ? <span className="asd-swatch" style={{ background: swatch }} aria-hidden /> : null}
        <span className="asd-sort__label">{label}</span>
        {align !== "right" ? <Icon className="asd-sort__icon" aria-hidden /> : null}
      </button>
    </th>
  );
}

/**
 * Bảng điểm danh theo bộ phận: mỗi hàng một bộ phận, mỗi cột một loại nghỉ / ghi nhận.
 * Ô có số bấm được → danh sách NV đúng bộ phận × loại. Ô 0 ghi «—» nhạt.
 * Dưới 640px bảng đổi thành danh sách dòng (không cuộn ngang).
 */
function AttendanceComboDeptBoard({
  rows,
  metricKeys,
  showPresence,
  labelFor,
  presenceLabel,
  tl,
  getRank,
  onOpenCell,
}) {
  const [sort, setSort] = useState(null);
  const onSort = useCallback(
    (key, firstDir) => setSort((prev) => nextSort(prev, key, firstDir)),
    [],
  );
  const sortedRows = useMemo(() => sortRows(rows, sort), [rows, sort]);
  const deptLabel = tl("comboBoardDepartment", "Bộ phận");
  const staffLabel = tl("comboPeopleUnitLong", "Nhân viên");

  return (
    <>
      <div
        className="asd-board"
        role="region"
        aria-label={tl("comboBoardAria", "Bảng theo bộ phận")}
        tabIndex={0}
      >
        <table className="asd-board__table">
          <thead>
            <tr>
              <SortHeader
                label={deptLabel}
                sortKey="department"
                sort={sort}
                onSort={onSort}
                align="left"
                firstDir="asc"
                className="asd-board__dept-h"
              />
              <SortHeader
                label={staffLabel}
                sortKey="total"
                sort={sort}
                onSort={onSort}
                firstDir="desc"
                className="asd-board__num-h"
              />
              {showPresence ? (
                <SortHeader
                  label={presenceLabel}
                  sortKey="presence"
                  sort={sort}
                  onSort={onSort}
                  align="left"
                  firstDir="asc"
                  className="asd-board__presence-h"
                />
              ) : null}
              {metricKeys.map((k) => (
                <SortHeader
                  key={k}
                  label={labelFor(k)}
                  sortKey={k}
                  sort={sort}
                  onSort={onSort}
                  firstDir="desc"
                  className="asd-board__metric-h"
                  swatch={getAttendanceComboBarFillForMetricKey(k)}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedRows.map((row) => {
              const rank = getRank?.(row.department) ?? null;
              const present = row.checkedIn ?? 0;
              const presentPct = Math.min(100, comboPresenceRate(row) * 100);
              return (
                <tr key={row.department}>
                  <th scope="row" className="asd-board__dept">
                    <button
                      type="button"
                      className="asd-board__dept-btn"
                      onClick={() => onOpenCell(row.department, "total")}
                      disabled={!row.total}
                      title={tl("comboDeptAttendanceDetail", "Xem chi tiết")}
                    >
                      {rank != null ? <span className="asd-board__rank">{rank}</span> : null}
                      <span className="asd-board__dept-name">{row.department}</span>
                    </button>
                  </th>
                  <td className="asd-board__num">{row.total}</td>
                  {showPresence ? (
                    <td className="asd-board__presence">
                      <button
                        type="button"
                        className="asd-board__presence-btn"
                        onClick={() => onOpenCell(row.department, "checkedIn")}
                        disabled={!present}
                        aria-label={`${row.department} · ${presenceLabel}: ${present} / ${row.total}`}
                      >
                        <span className="asd-presence-bar" aria-hidden>
                          <span style={{ width: `${presentPct}%` }} />
                        </span>
                        <span className="asd-board__presence-value">{present}</span>
                        <span className="asd-board__presence-pct">
                          {formatComboShare(present, row.total)}
                        </span>
                      </button>
                    </td>
                  ) : null}
                  {metricKeys.map((k) => {
                    const n = row[k] ?? 0;
                    if (!n) {
                      return (
                        <td key={k} className="asd-board__cell asd-board__cell--empty">
                          —
                        </td>
                      );
                    }
                    const tint = cellTint(n, row.total);
                    return (
                      <td key={k} className="asd-board__cell">
                        <button
                          type="button"
                          className="asd-board__cell-btn"
                          style={{
                            background: `color-mix(in srgb, var(--app-primary) ${tint}%, var(--app-surface))`,
                          }}
                          onClick={() => onOpenCell(row.department, k)}
                          title={`${labelFor(k)}: ${n} (${formatComboShare(n, row.total)})`}
                          aria-label={`${row.department} · ${labelFor(k)}: ${n}`}
                        >
                          {n}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Màn hẹp: danh sách dòng — tên + chấm công bên phải, thanh, rồi các ghi nhận có phát sinh. */}
      <ul className="asd-rows" aria-label={tl("comboBoardAria", "Bảng theo bộ phận")}>
        {sortedRows.map((row) => {
          const rank = getRank?.(row.department) ?? null;
          const present = row.checkedIn ?? 0;
          const presentPct = Math.min(100, comboPresenceRate(row) * 100);
          const issues = metricKeys.filter((k) => (row[k] ?? 0) > 0);
          return (
            <li key={row.department} className="asd-rows__item">
              <button
                type="button"
                className="asd-rows__head"
                onClick={() => onOpenCell(row.department, "total")}
                disabled={!row.total}
              >
                <span className="asd-rows__name">
                  {rank != null ? <span className="asd-board__rank">{rank}</span> : null}
                  {row.department}
                </span>
                <span className="asd-rows__figure">
                  {showPresence ? (
                    <>
                      {present}
                      <span className="asd-rows__of"> / {row.total}</span>
                    </>
                  ) : (
                    row.total
                  )}
                </span>
              </button>
              {showPresence ? (
                <span className="asd-presence-bar asd-rows__bar" aria-hidden>
                  <span style={{ width: `${presentPct}%` }} />
                </span>
              ) : null}
              {issues.length > 0 ? (
                <ul className="asd-rows__chips">
                  {issues.map((k) => (
                    <li key={k}>
                      <button
                        type="button"
                        className="asd-chip asd-chip--sm"
                        onClick={() => onOpenCell(row.department, k)}
                      >
                        <span
                          className="asd-swatch"
                          style={{ background: getAttendanceComboBarFillForMetricKey(k) }}
                          aria-hidden
                        />
                        {labelFor(k)}
                        <strong>{row[k]}</strong>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default memo(AttendanceComboDeptBoard);
