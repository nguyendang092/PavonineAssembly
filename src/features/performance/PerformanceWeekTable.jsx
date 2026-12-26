import { memo, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  LuCircleAlert,
  LuCircleCheck,
  LuPlus,
  LuTrash2,
  LuTriangleAlert,
} from "react-icons/lu";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import IconButton from "@/components/ui/IconButton";
import { cx, fieldClass } from "@/components/ui/uiClasses";
import { isRemovableTeam } from "./performanceChartData";
import { resolveAchievementStatus, teamColor } from "./performanceChartTheme";

/** Mức đạt → tông Badge (màu thanh tiến độ lấy từ `resolveAchievementStatus`, chung với biểu đồ). */
const LEVEL_TONE = { good: "success", warn: "warning", bad: "danger" };
const LEVEL_ICON = {
  good: LuCircleCheck,
  warn: LuTriangleAlert,
  bad: LuCircleAlert,
};

const numberInputClass = cx(
  "perf-num-input w-20 text-right tabular-nums",
  fieldClass({ size: "sm", inline: true }),
);

function ProgressCell({ pct, formatPct }) {
  const { color, bg } = resolveAchievementStatus(pct);
  return (
    <div className="flex min-w-[10rem] items-center gap-2.5">
      <div
        className="h-2.5 flex-1 overflow-hidden rounded-full"
        style={{ background: bg }}
        aria-hidden
      >
        <div
          className="h-full rounded-full"
          style={{
            width: `${Math.min(100, Math.max(0, pct))}%`,
            background: color,
          }}
        />
      </div>
      <span className="w-14 text-right text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
        {formatPct(pct)}
      </span>
    </div>
  );
}

function StatusBadge({ pct }) {
  const { t } = useTranslation();
  const status = resolveAchievementStatus(pct);
  const Icon = LEVEL_ICON[status.level];
  return (
    <Badge tone={LEVEL_TONE[status.level]}>
      <span className="inline-flex items-center gap-1">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {t(status.labelKey, status.labelDefault)}
      </span>
    </Badge>
  );
}

/** Còn thiếu bao nhiêu để đạt mục tiêu năm (đỏ), hoặc đã vượt (xanh). */
function RemainingCell({ total, target, formatNumber }) {
  const { t } = useTranslation();
  const gap = target - total;
  if (gap > 0)
    return (
      <span className="font-medium tabular-nums text-red-600 dark:text-red-400">
        {t("performanceChart.remainingShort", { n: formatNumber(gap) })}
      </span>
    );
  return (
    <span className="font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
      {gap < 0
        ? t("performanceChart.exceededShort", { n: formatNumber(-gap) })
        : t("performanceChart.reachedShort")}
    </span>
  );
}

/**
 * Bảng chính: mỗi team một dòng — ô nhập tuần đang báo cáo (cột nổi bật), lũy kế, mục tiêu,
 * tiến độ. Chế độ "Sửa mục tiêu & team" mở ô mục tiêu, nút xoá team thêm và dòng thêm team.
 */
function PerformanceWeekTable({
  rows,
  summaries,
  totals,
  week,
  year,
  canEdit,
  editTargets,
  formatNumber,
  formatPct,
  onChangeCell,
  newTeamName,
  onNewTeamNameChange,
  onAddTeam,
  onRemoveTeam,
}) {
  const { t } = useTranslation();
  const tableRef = useRef(null);

  /** Enter → sang ô cùng cột ở team kế tiếp (nhập nhanh từ trên xuống). */
  const handleKeyDown = useCallback((event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const { col, row } = event.currentTarget.dataset;
    const next = tableRef.current?.querySelector(
      `input[data-col="${col}"][data-row="${Number(row) + 1}"]`,
    );
    if (next) next.focus();
    else event.currentTarget.blur();
  }, []);

  const selectAll = useCallback((event) => event.currentTarget.select(), []);

  return (
    <div className="perf-table-wrap overflow-x-auto">
      <table ref={tableRef} className="perf-table w-full text-sm">
        <thead>
          <tr>
            <th className="perf-table__sticky text-left">
              {t("performanceChart.colTeam")}
            </th>
            <th className="perf-table__week text-right">
              {t("performanceChart.colWeek", { week })}
            </th>
            <th className="text-right">
              {t("performanceChart.colCumulative", { week })}
            </th>
            <th className="text-right">{t("performanceChart.colTarget")}</th>
            <th className="text-right">{t("performanceChart.colRemaining")}</th>
            <th className="text-left">{t("performanceChart.colProgress")}</th>
            <th className="text-left">{t("performanceChart.colStatus")}</th>
            {editTargets ? <th aria-hidden /> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const s = summaries[i];
            const removable = editTargets && isRemovableTeam(year, row.team);
            const level = resolveAchievementStatus(s.pct).level;
            return (
              <tr key={row.team || i} data-level={level}>
                <th
                  scope="row"
                  className="perf-table__sticky perf-table__team text-left font-semibold"
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: teamColor(i) }}
                      aria-hidden
                    />
                    {row.team}
                  </span>
                </th>
                <td className="perf-table__week text-right">
                  {canEdit ? (
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={s.weekValue}
                      data-col="week"
                      data-row={i}
                      onChange={(e) =>
                        onChangeCell(i, `W${week}`, e.target.value)
                      }
                      onFocus={selectAll}
                      onKeyDown={handleKeyDown}
                      aria-label={t("performanceChart.weekInputAria", {
                        team: row.team,
                        week,
                      })}
                      className={numberInputClass}
                    />
                  ) : (
                    <span className="font-semibold tabular-nums">
                      {formatNumber(s.weekValue)}
                    </span>
                  )}
                </td>
                <td className="text-right tabular-nums">
                  {formatNumber(s.total)}
                </td>
                <td className="text-right">
                  {editTargets ? (
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={row.target}
                      data-col="target"
                      data-row={i}
                      onChange={(e) =>
                        onChangeCell(i, "target", e.target.value)
                      }
                      onFocus={selectAll}
                      onKeyDown={handleKeyDown}
                      aria-label={t("performanceChart.targetInputAria", {
                        team: row.team,
                      })}
                      className={numberInputClass}
                    />
                  ) : (
                    <span className="tabular-nums">
                      {formatNumber(s.target)}
                    </span>
                  )}
                </td>
                <td className="text-right">
                  <RemainingCell
                    total={s.total}
                    target={s.target}
                    formatNumber={formatNumber}
                  />
                </td>
                <td>
                  <ProgressCell pct={s.pct} formatPct={formatPct} />
                </td>
                <td>
                  <StatusBadge pct={s.pct} />
                </td>
                {editTargets ? (
                  <td className="w-10 text-right">
                    {removable ? (
                      <IconButton
                        icon={LuTrash2}
                        tone="danger"
                        label={t("performanceChart.removeTeam", {
                          team: row.team,
                        })}
                        onClick={() => onRemoveTeam(i)}
                      />
                    ) : null}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="perf-table__sticky text-left">
              {t("performanceChart.rowTotal")}
            </th>
            <td className="perf-table__week text-right tabular-nums">
              {formatNumber(totals.weekValue)}
            </td>
            <td className="text-right tabular-nums">
              {formatNumber(totals.total)}
            </td>
            <td className="text-right tabular-nums">
              {formatNumber(totals.target)}
            </td>
            <td className="text-right">
              <RemainingCell
                total={totals.total}
                target={totals.target}
                formatNumber={formatNumber}
              />
            </td>
            <td>
              <ProgressCell pct={totals.pct} formatPct={formatPct} />
            </td>
            <td>
              <StatusBadge pct={totals.pct} />
            </td>
            {editTargets ? <td /> : null}
          </tr>
          {editTargets ? (
            <tr className="perf-table__add">
              <td colSpan={8}>
                <form
                  className="flex flex-wrap items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    onAddTeam();
                  }}
                >
                  <input
                    type="text"
                    value={newTeamName}
                    onChange={(e) => onNewTeamNameChange(e.target.value)}
                    placeholder={t("performanceChart.addTeamPlaceholder")}
                    aria-label={t("performanceChart.addTeamPlaceholder")}
                    className={fieldClass({
                      size: "sm",
                      inline: true,
                      className: "w-48",
                    })}
                  />
                  <Button type="submit" size="sm" icon={LuPlus}>
                    {t("performanceChart.addTeam")}
                  </Button>
                </form>
              </td>
            </tr>
          ) : null}
        </tfoot>
      </table>
    </div>
  );
}

export default memo(PerformanceWeekTable);
