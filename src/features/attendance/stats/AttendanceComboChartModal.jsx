import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  COMBO_DASHBOARD_TILES,
  COMBO_DASHBOARD_TILE_KEYS_PRODUCTION,
  COMBO_DASHBOARD_TILE_KEYS_PRODUCTION_DETAIL,
  COMBO_STATS_PRODUCTION_DEPT_PICKER_LABELS,
  mergeComboProductionDeptPickerKeys,
  filterEmployeesByComboDepartment,
} from "./attendanceComboChartConfig";
import { sortEmployeesStableAsc } from "@/domain/hr/employeeSort";
import { isSeasonalAttendanceRoot } from "@/domain/hr/seasonalStt";
import AttendanceComboDeptBoard, {
  comboPresenceRate,
  formatComboShare,
} from "./AttendanceComboDeptBoard";
import AttendanceComboDeptCard, {
  COMBO_LEAVE_KEYS,
  comboTint,
  isComboLeaveKey,
} from "./AttendanceComboDeptCard";
import AttendanceComboStatDetailPanel from "./AttendanceComboStatDetailPanel";
import AttendanceComboProductionDeptPicker from "./AttendanceComboProductionDeptPicker";
import {
  LuChevronLeft,
  LuChevronRight,
  LuListOrdered,
  LuX,
  LuGitCompareArrows,
  LuLayoutGrid,
  LuUsers,
  LuUserCheck,
  LuUserX,
  LuCalendarX2,
  LuClock3,
  LuTable2,
} from "react-icons/lu";
import { getAttendanceComboBarFillForMetricKey } from "@/domain/hr/gioVaoTypeOptions";
import {
  getDateKeyByAddDays,
  getDateKeyBySubtractDays,
  getTodayDateKeyLocal,
} from "@/utils/dateKey";
import LoadingBlock from "@/components/ui/LoadingBlock";
import "./attendanceStatsDashboard.css";

function AttendanceComboChartModal({
  open,
  onClose,
  comboDashboardGroup,
  setComboDashboardGroup,
  comboProductionDeptCatalog = [],
  comboProductionDeptOrder = [],
  onPersistComboProductionDeptOrder,
  getComboProductionDeptChartRank,
  selectedDate,
  setSelectedDate,
  tl,
  t,
  comboDashboardStats,
  comboChartData,
  comboChartBodyReady,
  comboChartRowsVisible,
  comboChartDataOrdered,
  comboStatDetailKey,
  setComboStatDetailKey,
  comboStatLabelByKey,
  comboStatDetailEmployees = [],
  attendanceRootPath = "attendance",
  compareEmployeesBusy = false,
  onCompareEmployees,
  normalizeDepartment,
  onEditEmployee,
  canEditEmployee,
}) {
  const isSeasonalAttendance = isSeasonalAttendanceRoot(attendanceRootPath);
  const comboGroupMetricKeys = useMemo(
    () =>
      comboDashboardGroup === "production"
        ? COMBO_DASHBOARD_TILE_KEYS_PRODUCTION_DETAIL
        : COMBO_DASHBOARD_TILE_KEYS_PRODUCTION,
    [comboDashboardGroup],
  );
  const comboDashboardTileKeySet = useMemo(
    () => new Set(comboGroupMetricKeys),
    [comboGroupMetricKeys],
  );

  const [productionDeptPickerOpen, setProductionDeptPickerOpen] =
    useState(false);
  const [productionDeptPickerDraft, setProductionDeptPickerDraft] = useState(
    [],
  );
  const [comboStatDetailDepartment, setComboStatDetailDepartment] =
    useState(null);
  const [statsView, setStatsView] = useState("cards");
  const [cardOrder, setCardOrder] = useState("stt");
  const cardRows = useMemo(
    () =>
      cardOrder === "low"
        ? [...comboChartRowsVisible].sort(
            (a, b) => comboPresenceRate(a) - comboPresenceRate(b),
          )
        : comboChartRowsVisible,
    [comboChartRowsVisible, cardOrder],
  );

  const handleCompareEmployeesClick = useCallback(() => {
    void onCompareEmployees?.();
  }, [onCompareEmployees]);

  const unknownDepartmentLabel = tl("unknownDepartment", "Chưa phân bộ phận");

  const openMetricDetail = useCallback(
    (key) => {
      setComboStatDetailDepartment(null);
      setComboStatDetailKey(key);
    },
    [setComboStatDetailKey],
  );

  /** Mở danh sách NV theo bộ phận × chỉ số (`total` = cả bộ phận). */
  const openDeptMetric = useCallback(
    (department, key = "total") => {
      setComboStatDetailDepartment(department || null);
      setComboStatDetailKey(key);
    },
    [setComboStatDetailKey],
  );

  const closeStatDetail = useCallback(() => {
    setComboStatDetailDepartment(null);
    setComboStatDetailKey(null);
  }, [setComboStatDetailKey]);

  useEffect(() => {
    if (!comboStatDetailKey) setComboStatDetailDepartment(null);
  }, [comboStatDetailKey]);

  const detailEmployees = useMemo(() => {
    const filtered = filterEmployeesByComboDepartment(
      comboStatDetailEmployees,
      comboStatDetailDepartment,
      normalizeDepartment,
      unknownDepartmentLabel,
    );
    return sortEmployeesStableAsc(filtered, {
      seasonal: isSeasonalAttendance,
    });
  }, [
    comboStatDetailEmployees,
    comboStatDetailDepartment,
    normalizeDepartment,
    unknownDepartmentLabel,
    isSeasonalAttendance,
  ]);

  const productionDeptLabelForPicker = useCallback(
    (mk) =>
      comboProductionDeptCatalog.find((c) => c.matchKey === mk)?.label ??
      COMBO_STATS_PRODUCTION_DEPT_PICKER_LABELS[mk] ??
      mk,
    [comboProductionDeptCatalog],
  );

  const openProductionDeptPicker = useCallback(() => {
    const base =
      comboProductionDeptOrder.length > 0
        ? [...comboProductionDeptOrder]
        : mergeComboProductionDeptPickerKeys(comboProductionDeptCatalog);
    setProductionDeptPickerDraft(base);
    setProductionDeptPickerOpen(true);
  }, [comboProductionDeptOrder, comboProductionDeptCatalog]);

  const toggleProductionDeptDraftKey = useCallback((mk) => {
    setProductionDeptPickerDraft((prev) => {
      const i = prev.indexOf(mk);
      if (i >= 0) return prev.filter((_, j) => j !== i);
      return [...prev, mk];
    });
  }, []);

  const moveProductionDeptDraftKey = useCallback((index, dir) => {
    setProductionDeptPickerDraft((prev) => {
      const j = index + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
  }, []);

  const saveProductionDeptPicker = useCallback(() => {
    const list =
      productionDeptPickerDraft.length > 0
        ? [...productionDeptPickerDraft]
        : mergeComboProductionDeptPickerKeys(comboProductionDeptCatalog);
    onPersistComboProductionDeptOrder?.(list);
    setProductionDeptPickerOpen(false);
  }, [
    productionDeptPickerDraft,
    comboProductionDeptCatalog,
    onPersistComboProductionDeptOrder,
  ]);

  if (!open) return null;

  const detailMetricLabel = comboStatDetailDepartment
    ? [
        comboStatDetailDepartment,
        comboStatDetailKey && comboStatDetailKey !== "total"
          ? comboStatLabelByKey[comboStatDetailKey]
          : null,
        selectedDate,
      ]
        .filter(Boolean)
        .join(" · ")
    : comboStatDetailKey != null
      ? (comboStatLabelByKey[comboStatDetailKey] ?? "")
      : "";

  const todayKey = getTodayDateKeyLocal();
  const showPresence = comboDashboardTileKeySet.has("checkedIn");
  /** Cột / chip: chỉ các chỉ số có phát sinh hôm nay (bảng gọn, không cột trống). */
  const activeMetricKeys = COMBO_DASHBOARD_TILES.map((tile) => tile.key).filter(
    (k) =>
      k !== "checkedIn" &&
      comboDashboardTileKeySet.has(k) &&
      comboDashboardStats[k] > 0,
  );
  const totalStaff = comboDashboardStats.total;
  const presentStaff = comboDashboardStats.checkedIn ?? 0;
  const presentPct =
    totalStaff > 0 ? Math.min(100, (presentStaff / totalStaff) * 100) : 0;
  const notCheckedStaff = Math.max(0, totalStaff - presentStaff);
  const hasLeaveColumns = comboGroupMetricKeys.some(isComboLeaveKey);
  const sumKeys = (keys) =>
    keys.reduce((n, k) => n + (comboDashboardStats[k] ?? 0), 0);
  const leaveCount = sumKeys(COMBO_LEAVE_KEYS);
  const anomalyCount = sumKeys(
    comboGroupMetricKeys.filter(
      (k) => k !== "checkedIn" && !isComboLeaveKey(k),
    ),
  );
  /** Bộ phận có tỷ lệ chấm công thấp nhất (trên toàn bộ dữ liệu, không chỉ phần đã hiện). */
  let lowestDept = null;
  for (const row of comboChartData) {
    if (!row?.total) continue;
    if (!lowestDept || comboPresenceRate(row) < comboPresenceRate(lowestDept))
      lowestDept = row;
  }
  const metricLabel = (k) =>
    k === "nonStandardTimeIn"
      ? tl("nonStandardTimeInShort", "≠ HH:MM")
      : (comboStatLabelByKey[k] ?? k);
  const groupOptions = [
    {
      id: "production",
      label: tl("comboDashboardGroupProduction", "Sản xuất"),
    },
    { id: "hr", label: tl("comboDashboardGroupHr", "Nhân sự") },
  ];

  return (
    <div
      className="asd-backdrop"
      style={{ zIndex: "var(--z-modal-backdrop, 1200)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="asd-title"
    >
      <div className="asd-panel">
        <header className="asd-header">
          <div className="asd-header__top">
            <div className="min-w-0">
              <h3 id="asd-title" className="asd-title">
                {tl("comboChartTitle", "Thống kê điểm danh theo bộ phận")}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="asd-icon-btn asd-icon-btn--ghost"
              aria-label={t("attendanceList.close")}
            >
              <LuX aria-hidden />
            </button>
          </div>

          <div className="asd-toolbar">
            <div className="asd-segmented" role="tablist">
              {groupOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={comboDashboardGroup === opt.id}
                  onClick={() => setComboDashboardGroup(opt.id)}
                  className={`asd-segmented__btn${comboDashboardGroup === opt.id ? " is-active" : ""}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="asd-datenav">
              <button
                type="button"
                className="asd-icon-btn"
                onClick={() =>
                  setSelectedDate(getDateKeyBySubtractDays(selectedDate, 1))
                }
                aria-label={tl("dailyReportPrevDay", "Ngày trước")}
                title={tl("dailyReportPrevDay", "Ngày trước")}
              >
                <LuChevronLeft aria-hidden />
              </button>
              <input
                type="date"
                value={selectedDate}
                max={todayKey}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="asd-date"
                aria-label={tl("dailyReportDateLabel", "Ngày")}
              />
              <button
                type="button"
                className="asd-icon-btn"
                onClick={() =>
                  setSelectedDate(getDateKeyByAddDays(selectedDate, 1))
                }
                disabled={selectedDate >= todayKey}
                aria-label={tl("dailyReportNextDay", "Ngày sau")}
                title={tl("dailyReportNextDay", "Ngày sau")}
              >
                <LuChevronRight aria-hidden />
              </button>
            </div>

            {comboDashboardGroup === "production" ? (
              <div className="asd-toolbar__actions">
                <button
                  type="button"
                  onClick={openProductionDeptPicker}
                  className="asd-btn"
                >
                  <LuListOrdered aria-hidden />
                  {tl("comboProductionDeptPickerButton", "STT")}
                </button>
                <button
                  type="button"
                  onClick={handleCompareEmployeesClick}
                  disabled={compareEmployeesBusy}
                  className="asd-btn asd-btn--primary"
                >
                  <LuGitCompareArrows aria-hidden />
                  {tl("compareEmployeesButton", "So sánh")}
                </button>
              </div>
            ) : null}
          </div>
        </header>

        <div className="asd-body">
          {comboChartData.length === 0 ? (
            <div className="asd-empty">{tl("noData", "Không có dữ liệu")}</div>
          ) : (
            <>
              <section
                className="asd-stats"
                aria-label={tl("comboSummaryAria", "Tổng hợp chỉ số")}
              >
                <div className="asd-stat asd-stat--brand">
                  <p className="asd-stat__label">
                    <span className="asd-stat__icon" aria-hidden>
                      <LuUsers />
                    </span>
                    {tl("comboPeopleUnitLong", "Nhân viên")}
                  </p>
                  <p className="asd-stat__value">{totalStaff}</p>
                  <p className="asd-stat__meta">
                    {tl("comboStatDeptCount", "{{count}} bộ phận", {
                      count: comboChartData.length,
                    })}
                    <button
                      type="button"
                      className="asd-link-btn"
                      onClick={() => openMetricDetail("total")}
                    >
                      {tl("comboViewAllStaff", "Xem danh sách")}
                    </button>
                  </p>
                </div>
                <div className="asd-stat asd-stat--success">
                  <p className="asd-stat__label">
                    <span className="asd-stat__icon" aria-hidden>
                      <LuUserCheck />
                    </span>
                    {comboStatLabelByKey.checkedIn}
                  </p>
                  <p className="asd-stat__value">
                    {presentStaff}
                    <span className="asd-stat__unit">
                      {formatComboShare(presentStaff, totalStaff)}
                    </span>
                  </p>
                  <span
                    className="asd-presence-bar asd-stat__bar"
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(presentPct)}
                    aria-label={comboStatLabelByKey.checkedIn}
                  >
                    <span style={{ width: `${presentPct}%` }} />
                  </span>
                </div>
                <div className="asd-stat asd-stat--warning">
                  <p className="asd-stat__label">
                    <span className="asd-stat__icon" aria-hidden>
                      <LuUserX />
                    </span>
                    {tl("comboStatNotChecked", "Chưa chấm công")}
                  </p>
                  <p className="asd-stat__value">
                    {notCheckedStaff}
                    <span className="asd-stat__unit">
                      {formatComboShare(notCheckedStaff, totalStaff)}
                    </span>
                  </p>
                  <p className="asd-stat__meta">
                    {lowestDept ? (
                      <>
                        {tl("comboStatLowestShort", "Thấp nhất:")}
                        <button
                          type="button"
                          className="asd-link-btn asd-link-btn--truncate"
                          onClick={() =>
                            openDeptMetric(lowestDept.department, "total")
                          }
                          title={lowestDept.department}
                        >
                          {lowestDept.department}{" "}
                          {formatComboShare(
                            lowestDept.checkedIn ?? 0,
                            lowestDept.total,
                          )}
                        </button>
                      </>
                    ) : null}
                  </p>
                </div>
                <div
                  className={`asd-stat ${hasLeaveColumns ? "asd-stat--danger" : "asd-stat--violet"}`}
                >
                  {hasLeaveColumns ? (
                    <>
                      <p className="asd-stat__label">
                        <span className="asd-stat__icon" aria-hidden>
                          <LuCalendarX2 />
                        </span>
                        {tl("comboStatLeave", "Nghỉ trong ngày")}
                      </p>
                      <p className="asd-stat__value">{leaveCount}</p>
                      <p className="asd-stat__meta">
                        {(comboDashboardStats.noPermit ?? 0) > 0 ? (
                          <button
                            type="button"
                            className="asd-link-btn"
                            onClick={() => openMetricDetail("noPermit")}
                          >
                            {tl("comboStatNoPermit", "{{count}} không phép", {
                              count: comboDashboardStats.noPermit,
                            })}
                          </button>
                        ) : (
                          tl(
                            "comboStatNoPermitNone",
                            "Không có ai nghỉ không phép",
                          )
                        )}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="asd-stat__label">
                        <span className="asd-stat__icon" aria-hidden>
                          <LuClock3 />
                        </span>
                        {tl("comboStatAnomaly", "Giờ vào bất thường")}
                      </p>
                      <p className="asd-stat__value">{anomalyCount}</p>
                      <p className="asd-stat__meta">
                        {tl(
                          "comboStatAnomalyHint",
                          "Lượt ghi nhận cần kiểm tra",
                        )}
                      </p>
                    </>
                  )}
                </div>
              </section>

              {activeMetricKeys.length > 0 ? (
                <section
                  className="asd-records"
                  aria-label={tl("comboRecordsLabel", "Ghi nhận trong ngày")}
                >
                  <p className="asd-records__label">
                    {tl("comboRecordsLabel", "Ghi nhận trong ngày")}
                  </p>
                  <ul className="asd-records__list">
                    {activeMetricKeys.map((k) => {
                      const color = getAttendanceComboBarFillForMetricKey(k);
                      return (
                        <li key={k}>
                          <button
                            type="button"
                            className="asd-tchip"
                            style={{
                              background: comboTint(color, 16),
                              borderColor: comboTint(color, 45),
                            }}
                            onClick={() => openMetricDetail(k)}
                          >
                            <span
                              className="asd-tchip__dot"
                              style={{ background: color }}
                              aria-hidden
                            />
                            {metricLabel(k)}
                            <strong>{comboDashboardStats[k]}</strong>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null}

              <div className="asd-viewbar">
                <h4 className="asd-viewbar__title">
                  {tl("comboDeptSectionTitle", "Theo bộ phận")}
                  <span>{comboChartData.length}</span>
                </h4>
                {statsView === "cards" ? (
                  <div
                    className="asd-segmented asd-segmented--sm"
                    role="group"
                    aria-label={tl("comboSortLabel", "Sắp xếp")}
                  >
                    {[
                      { id: "stt", label: tl("comboOrderDefault", "Theo STT") },
                      {
                        id: "low",
                        label: tl("comboOrderLowFirst", "Chấm công thấp trước"),
                      },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={cardOrder === opt.id}
                        className={`asd-segmented__btn${cardOrder === opt.id ? " is-active" : ""}`}
                        onClick={() => setCardOrder(opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div
                  className="asd-segmented asd-segmented--sm asd-viewbar__views"
                  role="group"
                  aria-label={tl("comboViewLabel", "Kiểu xem")}
                >
                  {[
                    {
                      id: "cards",
                      label: tl("comboViewCards", "Thẻ"),
                      Icon: LuLayoutGrid,
                    },
                    {
                      id: "table",
                      label: tl("comboViewTable", "Bảng"),
                      Icon: LuTable2,
                    },
                  ].map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={statsView === id}
                      className={`asd-segmented__btn${statsView === id ? " is-active" : ""}`}
                      onClick={() => setStatsView(id)}
                    >
                      <Icon aria-hidden />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {!comboChartBodyReady ? (
                <LoadingBlock className="min-h-[18rem]" />
              ) : statsView === "cards" ? (
                <div className="asd-cardgrid">
                  {cardRows.map((row) => (
                    <AttendanceComboDeptCard
                      key={row.department}
                      row={row}
                      rank={
                        comboDashboardGroup === "production"
                          ? (getComboProductionDeptChartRank?.(
                              row.department,
                            ) ?? null)
                          : null
                      }
                      metricKeys={activeMetricKeys}
                      labelFor={metricLabel}
                      presenceLabel={
                        comboStatLabelByKey.checkedIn ?? "checkedIn"
                      }
                      tl={tl}
                      onOpen={openDeptMetric}
                    />
                  ))}
                </div>
              ) : (
                <section className="asd-card asd-card--table">
                  <AttendanceComboDeptBoard
                    rows={comboChartRowsVisible}
                    metricKeys={activeMetricKeys}
                    showPresence={showPresence}
                    labelFor={metricLabel}
                    presenceLabel={comboStatLabelByKey.checkedIn ?? "checkedIn"}
                    tl={tl}
                    getRank={
                      comboDashboardGroup === "production"
                        ? getComboProductionDeptChartRank
                        : undefined
                    }
                    onOpenCell={openDeptMetric}
                  />
                </section>
              )}
            </>
          )}
        </div>

        <AttendanceComboStatDetailPanel
          comboStatDetailKey={comboStatDetailKey}
          detailMetricLabel={detailMetricLabel}
          detailEmployees={detailEmployees}
          metricLabels={comboStatLabelByKey}
          department={comboStatDetailDepartment}
          selectedDate={selectedDate}
          isSeasonalAttendance={isSeasonalAttendance}
          setComboStatDetailKey={closeStatDetail}
          tl={tl}
          t={t}
          onEditEmployee={onEditEmployee}
          canEditEmployee={canEditEmployee}
        />
        <AttendanceComboProductionDeptPicker
          open={productionDeptPickerOpen}
          onClose={() => setProductionDeptPickerOpen(false)}
          tl={tl}
          comboProductionDeptCatalog={comboProductionDeptCatalog}
          productionDeptPickerDraft={productionDeptPickerDraft}
          setProductionDeptPickerDraft={setProductionDeptPickerDraft}
          productionDeptLabelForPicker={productionDeptLabelForPicker}
          toggleProductionDeptDraftKey={toggleProductionDeptDraftKey}
          moveProductionDeptDraftKey={moveProductionDeptDraftKey}
          onPersistComboProductionDeptOrder={onPersistComboProductionDeptOrder}
          onSave={saveProductionDeptPicker}
        />
      </div>
    </div>
  );
}

export default memo(AttendanceComboChartModal);
