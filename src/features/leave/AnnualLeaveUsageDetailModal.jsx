import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ANNUAL_LEAVE_EMP } from "./annualLeaveFields";
import {
  formatAnnualLeaveDecimal,
  parseAnnualLeaveNumber,
} from "./annualLeaveCalculated";
import { buildAnnualLeaveDetailDisplayRowSnapshot } from "./annualLeaveDetailDisplayRow";
import { indexAnnualLeaveYearByEmpKey } from "./annualLeaveEmpKey";
import {
  useAnnualLeaveYearExternal,
  useLeaveAggYearExternal,
} from "./annualLeaveLiveExternalHooks";
import { readAnnualLeaveUsageDetailFromLeaveAggEmp } from "./annualLeaveStoredUsageDetail";
import {
  annualLeavePathForDateKey,
  attendanceListPathForAnnualLeaveYear,
} from "./annualLeaveCrossLinks";
import ModalHeader from "@/components/ui/ModalHeader";
import {
  cx,
  fieldClass,
  modalScrimClass,
  modalSurfaceClass,
} from "@/components/ui/uiClasses";
import { LuShieldCheck } from "react-icons/lu";
import "./annualLeaveManager.css";
import "./annualLeaveDetailSidebar.css";
import AnnualLeaveEmployeeTimePopup from "./AnnualLeaveEmployeeTimePopup";
import AnnualLeaveUsedDaysPopup from "./AnnualLeaveUsedDaysPopup";
import AnnualLeaveLeaveDayDetailPopup from "./AnnualLeaveLeaveDayDetailPopup";
import { buildYearOptions } from "./annualLeavePopupFormat";

function getEmployeeInitials(fullName) {
  const parts = String(fullName ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function AnnualLeaveDetailSidebar({ row, year, t, onClose, onOpenWorkHours }) {
  const name = row[ANNUAL_LEAVE_EMP.FULL_NAME] ?? "";
  const mnv = String(row[ANNUAL_LEAVE_EMP.MNV_PREFIX] ?? "").trim();
  const dept = String(row[ANNUAL_LEAVE_EMP.SUB_DEPARTMENT] ?? "").trim();
  const annualLeavePath = annualLeavePathForDateKey(`${year}-06-01`);
  const attendancePath = attendanceListPathForAnnualLeaveYear(year);

  const navItems = [
    {
      key: "home",
      to: attendancePath,
      label: t("annualLeave.sidebarHome", { defaultValue: "Trang chủ" }),
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
        >
          <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5z" />
        </svg>
      ),
      active: false,
    },
    {
      key: "leave",
      to: annualLeavePath,
      label: t("annualLeave.sidebarLeave", { defaultValue: "Nghỉ phép" }),
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
        >
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M8 3v4M16 3v4M3 11h18" />
        </svg>
      ),
      active: true,
    },
    {
      key: "attendance",
      action: "workHours",
      label: t("annualLeave.sidebarWorkHours", { defaultValue: "Chấm công" }),
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
        >
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v4l3 2" />
        </svg>
      ),
      active: false,
    },
    {
      key: "personal",
      disabled: true,
      label: t("annualLeave.sidebarPersonal", { defaultValue: "Cá nhân" }),
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
        >
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6" />
        </svg>
      ),
      active: false,
    },
  ];

  return (
    <aside
      className="annual-leave-detail-sidebar"
      aria-label={t("annualLeave.sidebarAria", {
        defaultValue: "Menu phép năm",
      })}
    >
      <div className="annual-leave-detail-sidebar-brand">
        <span className="annual-leave-detail-sidebar-brand-logo">Pavonine</span>
      </div>

      <div className="annual-leave-detail-sidebar-profile">
        <div className="annual-leave-detail-sidebar-avatar" aria-hidden>
          {getEmployeeInitials(name)}
        </div>
        <div className="annual-leave-detail-sidebar-profile-text">
          <p className="annual-leave-detail-sidebar-profile-name">{name}</p>
          <p className="annual-leave-detail-sidebar-profile-meta">
            {mnv ? `MNV ${mnv}` : "—"}
            {dept ? ` · ${dept}` : ""}
          </p>
        </div>
      </div>

      <nav className="annual-leave-detail-sidebar-nav">
        {navItems.map((item) =>
          item.active ? (
            <span
              key={item.key}
              className="annual-leave-detail-sidebar-link annual-leave-detail-sidebar-link-active"
              aria-current="page"
            >
              <span className="annual-leave-detail-sidebar-link-icon">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </span>
          ) : item.action === "workHours" ? (
            <button
              key={item.key}
              type="button"
              className="annual-leave-detail-sidebar-link"
              onClick={onOpenWorkHours}
            >
              <span className="annual-leave-detail-sidebar-link-icon">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          ) : item.disabled ? (
            <span
              key={item.key}
              className="annual-leave-detail-sidebar-link annual-leave-detail-sidebar-link-disabled"
              aria-disabled="true"
            >
              <span className="annual-leave-detail-sidebar-link-icon">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </span>
          ) : (
            <Link
              key={item.key}
              to={item.to}
              className="annual-leave-detail-sidebar-link"
              onClick={onClose}
            >
              <span className="annual-leave-detail-sidebar-link-icon">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </Link>
          ),
        )}
      </nav>

      <Link
        to={annualLeavePath}
        className="annual-leave-detail-sidebar-cta"
        onClick={onClose}
      >
        <span aria-hidden>+</span>
        {t("annualLeave.sidebarCreateRequest", {
          defaultValue: "Tạo yêu cầu mới",
        })}
      </Link>
    </aside>
  );
}

function formatDateKeyDayMonth(dateKey) {
  if (!dateKey || typeof dateKey !== "string") return dateKey;
  const [, m, d] = dateKey.split("-");
  if (!m || !d) return dateKey;
  return `${d}/${m}`;
}

function formatYearMonthVi(yearMonth) {
  if (!yearMonth || typeof yearMonth !== "string") return yearMonth;
  const [y, m] = yearMonth.split("-");
  if (!y || !m) return yearMonth;
  return `${m}/${y}`;
}

function normalizeUsageDetailMonths(detail) {
  if (!detail?.months) return [];
  return Array.isArray(detail.months) ? detail.months : [];
}

function clampPercent(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function formatSummaryDayCount(value, t) {
  const n = parseAnnualLeaveNumber(value);
  const display = Number.isInteger(n) ? String(n) : formatAnnualLeaveDecimal(n);
  return { display, unit: t("annualLeave.dayUnit", { defaultValue: "Ngày" }) };
}

function monthHasUsage(month) {
  const days = Array.isArray(month?.days) ? month.days : [];
  return (
    days.length > 0 ||
    (month?.pnCount ?? 0) > 0 ||
    (month?.halfPnCount ?? 0) > 0
  );
}

const ANNUAL_LEAVE_DETAIL_RECENT_MONTH_COUNT = 3;

function CalendarCardIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14v11zM7 11h2v2H7v-2zm4 0h2v2h-2v-2zm4 0h2v2h-2v-2z"
      />
    </svg>
  );
}

function BriefcaseCardIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M10 4h4a2 2 0 0 1 2 2v1h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3V6a2 2 0 0 1 2-2zm4 3V6h-4v1h4z"
      />
    </svg>
  );
}

function ChecklistCardIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M7 4h14v2H7V4zm0 6h14v2H7v-2zm0 6h14v2H7v-2zM3 5h2v2H3V5zm0 6h2v2H3v-2zm0 6h2v2H3v-2z"
      />
    </svg>
  );
}

function ChartSectionIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M3 13h2v8H3v-8zm4-6h2v14H7V7zm4 4h2v10h-2V11zm4-7h2v17h-2V4z"
      />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      aria-hidden
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M14 3h7v7h-2V6.41l-9.29 9.3-1.42-1.42 9.3-9.29H14V3zM5 5h6V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6h-2v6H5V5z"
      />
    </svg>
  );
}

function SummaryCard({
  tone,
  icon,
  label,
  value,
  unit,
  sub,
  progress,
  onClick,
  clickable = false,
}) {
  const className = [
    "annual-leave-detail-summary-card",
    `annual-leave-detail-summary-card-${tone}`,
    clickable ? "annual-leave-detail-summary-card-clickable" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      <div className="annual-leave-detail-summary-card-top">
        <span className="annual-leave-detail-summary-card-icon">{icon}</span>
        <span className="annual-leave-detail-summary-card-eyebrow">
          {label}
        </span>
      </div>
      <div className="annual-leave-detail-summary-value-wrap">
        <span className="annual-leave-detail-summary-value">{value}</span>
        <span className="annual-leave-detail-summary-unit">{unit}</span>
      </div>
      <span className="annual-leave-detail-summary-sub">{sub}</span>
      <div className="annual-leave-detail-summary-progress" aria-hidden>
        <div
          className="annual-leave-detail-summary-progress-fill"
          style={{ width: `${clampPercent(progress)}%` }}
        />
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={className}
        onClick={onClick}
        aria-label={label}
      >
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}

export default function AnnualLeaveUsageDetailModal({
  open,
  onClose,
  row,
  year,
  t,
  empKey = null,
  attendanceRootPath = "attendance",
  throughDateKey = null,
}) {
  const tableWrapRef = useRef(null);
  const [workHoursOpen, setWorkHoursOpen] = useState(false);
  const [usedDaysOpen, setUsedDaysOpen] = useState(false);
  const [selectedLeaveDay, setSelectedLeaveDay] = useState(null);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [selectedYear, setSelectedYear] = useState(Number(year));
  const { data: annualLeaveYearData, ready: annualLeaveYearReady } =
    useAnnualLeaveYearExternal(selectedYear, open && !!empKey);
  const { data: leaveAggYearData, ready: leaveAggYearReady } =
    useLeaveAggYearExternal(selectedYear, open && !!empKey);

  const yearOptions = useMemo(() => buildYearOptions(year), [year]);

  useEffect(() => {
    if (!open) {
      setWorkHoursOpen(false);
      setUsedDaysOpen(false);
      setSelectedLeaveDay(null);
      setShowAllHistory(false);
      return;
    }
    setSelectedYear(Number(year));
  }, [open, year]);

  useEffect(() => {
    if (!open) return;
    setShowAllHistory(false);
  }, [open, selectedYear]);

  const effectiveThroughDateKey = useMemo(() => {
    if (Number(selectedYear) !== Number(year)) return null;
    return throughDateKey;
  }, [selectedYear, year, throughDateKey]);

  const yearRowRaw = useMemo(() => {
    if (!empKey || !annualLeaveYearData) return null;
    return (
      indexAnnualLeaveYearByEmpKey(annualLeaveYearData)[empKey]?.raw ?? null
    );
  }, [annualLeaveYearData, empKey]);

  const yearDetail = useMemo(() => {
    if (!open || !empKey || !leaveAggYearReady) return null;
    const empNode = leaveAggYearData?.[empKey];
    return readAnnualLeaveUsageDetailFromLeaveAggEmp(
      empNode,
      selectedYear,
      effectiveThroughDateKey
        ? { throughDateKey: effectiveThroughDateKey }
        : null,
    );
  }, [
    open,
    empKey,
    leaveAggYearData,
    leaveAggYearReady,
    selectedYear,
    effectiveThroughDateKey,
  ]);

  const displayRow = useMemo(() => {
    if (!row) return null;
    return (
      buildAnnualLeaveDetailDisplayRowSnapshot({
        row,
        yearRowRaw,
        selectedYear,
        openYear: year,
        throughDateKey: effectiveThroughDateKey,
      }) ?? row
    );
  }, [row, yearRowRaw, selectedYear, year, effectiveThroughDateKey]);

  const yearLoading =
    open && !!empKey && (!leaveAggYearReady || !annualLeaveYearReady);

  useEffect(() => {
    if (!open) return;

    const html = document.documentElement;
    const body = document.body;
    const mainScroll = document.getElementById("app-main-scroll");
    const scrollY = window.scrollY;
    const mainScrollY = mainScroll?.scrollTop ?? 0;

    const prev = {
      htmlOverflow: html.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      mainOverflow: mainScroll?.style.overflow ?? "",
    };

    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    if (mainScroll) mainScroll.style.overflow = "hidden";

    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      html.style.overflow = prev.htmlOverflow;
      html.style.overscrollBehavior = prev.htmlOverscroll;
      body.style.overflow = prev.bodyOverflow;
      body.style.position = prev.bodyPosition;
      body.style.top = prev.bodyTop;
      body.style.left = prev.bodyLeft;
      body.style.right = prev.bodyRight;
      body.style.width = prev.bodyWidth;
      if (mainScroll) {
        mainScroll.style.overflow = prev.mainOverflow;
        mainScroll.scrollTop = mainScrollY;
      }
      window.scrollTo(0, scrollY);
    };
  }, [open, onClose]);

  const months = useMemo(
    () => normalizeUsageDetailMonths(yearDetail),
    [yearDetail],
  );

  const visibleMonths = useMemo(() => {
    if (showAllHistory) return months;
    return months.slice(0, ANNUAL_LEAVE_DETAIL_RECENT_MONTH_COUNT);
  }, [months, showAllHistory]);

  const canExpandHistory =
    months.length > ANNUAL_LEAVE_DETAIL_RECENT_MONTH_COUNT;

  const activeMonthKey = useMemo(() => {
    const hit = visibleMonths.find(
      (month) => !month.displayOnly && monthHasUsage(month),
    );
    return hit?.yearMonth ?? null;
  }, [visibleMonths]);

  if (!open || !row) return null;

  const summaryRow = displayRow ?? row;
  const name = summaryRow[ANNUAL_LEAVE_EMP.FULL_NAME] ?? "";
  const mnv = String(summaryRow[ANNUAL_LEAVE_EMP.MNV_PREFIX] ?? "").trim();
  const dept = String(summaryRow[ANNUAL_LEAVE_EMP.SUB_DEPARTMENT] ?? "").trim();

  const totalAnnualLeave = parseAnnualLeaveNumber(
    summaryRow[ANNUAL_LEAVE_EMP.TOTAL_ANNUAL_LEAVE],
  );
  const annualLeaveUsed = parseAnnualLeaveNumber(
    summaryRow[ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_USED],
  );
  const availableAnnualLeave = parseAnnualLeaveNumber(
    summaryRow[ANNUAL_LEAVE_EMP.BALANCE],
  );

  const totalSummary = formatSummaryDayCount(totalAnnualLeave, t);
  const usedSummary = {
    display: formatAnnualLeaveDecimal(annualLeaveUsed),
    unit: t("annualLeave.dayUnit", { defaultValue: "Ngày" }),
  };
  const availableSummary = {
    display: formatAnnualLeaveDecimal(availableAnnualLeave),
    unit: t("annualLeave.dayUnit", { defaultValue: "Ngày" }),
  };

  const totalLeaveCap = totalAnnualLeave > 0 ? totalAnnualLeave : 1;
  const totalProgress = totalAnnualLeave > 0 ? 100 : 0;
  const usedProgress = (annualLeaveUsed / totalLeaveCap) * 100;
  const availableProgress = (availableAnnualLeave / totalLeaveCap) * 100;

  const scrollToHistory = () => {
    const el = tableWrapRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };

  const handleToggleHistory = () => {
    if (showAllHistory) {
      setShowAllHistory(false);
      return;
    }
    setShowAllHistory(true);
    window.requestAnimationFrame(() => scrollToHistory());
  };

  const modalContent = (
    <div
      className={cx("annual-leave-detail-overlay", modalScrimClass)}
      onClick={onClose}
      role="presentation"
    >
      <div
        className={cx("annual-leave-detail-modal", modalSurfaceClass)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="annual-leave-detail-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="annual-leave-detail-layout">
          <AnnualLeaveDetailSidebar
            row={summaryRow}
            year={selectedYear}
            t={t}
            onClose={onClose}
            onOpenWorkHours={() => setWorkHoursOpen(true)}
          />

          <div className="annual-leave-detail-main">
            <ModalHeader
              emphasis="solid"
              title={name || "—"}
              titleId="annual-leave-detail-title"
              subtitle={[
                t("annualLeave.usageDetailTitle", {
                  defaultValue: "Chi tiết phép năm",
                }),
                `MNV ${mnv || "—"}`,
                `${t("annualLeave.subDepartmentShort", { defaultValue: "BP" })} ${dept || "—"}`,
              ].join(" · ")}
              icon={LuShieldCheck}
              onClose={onClose}
            />

            <div className="annual-leave-detail-scope-bar">
              <p className="annual-leave-detail-scope-label">
                {t("annualLeave.detailViewYear", {
                  defaultValue: "Xem dữ liệu năm",
                })}
              </p>
              <label className="annual-leave-detail-year-select">
                <span className="annual-leave-detail-year-select-label">
                  {t("annualLeave.workHoursYearLabel", { defaultValue: "Năm" })}
                </span>
                <select
                  className={cx(
                    "annual-leave-detail-year-select-input",
                    fieldClass({ size: "sm", inline: true }),
                  )}
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  aria-label={t("annualLeave.workHoursYearLabel", {
                    defaultValue: "Năm",
                  })}
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="annual-leave-detail-summary">
              <SummaryCard
                tone="balance"
                icon={<CalendarCardIcon />}
                label={t("annualLeave.totalAnnualLeave", {
                  defaultValue: "Tổng phép năm",
                })}
                value={totalSummary.display}
                unit={totalSummary.unit}
                sub={t("annualLeave.totalAnnualLeaveSub", {
                  defaultValue: "Tổng phép năm đến tháng hiện tại",
                })}
                progress={totalProgress}
              />
              <SummaryCard
                tone="half"
                icon={<BriefcaseCardIcon />}
                label={t("annualLeave.annualLeaveUsed", {
                  defaultValue: "Phép năm đã sử dụng",
                })}
                value={usedSummary.display}
                unit={usedSummary.unit}
                sub={t("annualLeave.annualLeaveUsedClickHint", {
                  defaultValue:
                    "Theo cột ANNUAL LEAVE USED · Bấm xem danh sách",
                })}
                progress={usedProgress}
                clickable
                onClick={() => setUsedDaysOpen(true)}
              />
              <SummaryCard
                tone="used"
                icon={<ChecklistCardIcon />}
                label={t("annualLeave.availableAnnualLeave", {
                  defaultValue: "Phép năm khả dụng",
                })}
                value={availableSummary.display}
                unit={availableSummary.unit}
                sub={t("annualLeave.availableAnnualLeaveSub", {
                  defaultValue: "Theo cột BALANCE trên bảng phép năm",
                })}
                progress={availableProgress}
              />
            </div>

            {yearLoading ? (
              <div className="annual-leave-detail-empty" aria-busy="true">
                <span className="annual-leave-detail-empty-icon" aria-hidden>
                  ⏳
                </span>
                <p className="annual-leave-detail-empty-text">
                  {t("annualLeave.usageDetailLoading", {
                    defaultValue: "Đang tải dữ liệu...",
                  })}
                </p>
              </div>
            ) : (
              <div className="annual-leave-detail-section">
                <div className="annual-leave-detail-section-card">
                  <div className="annual-leave-detail-section-head">
                    <div className="annual-leave-detail-section-head-main">
                      <span
                        className="annual-leave-detail-section-icon"
                        aria-hidden
                      >
                        <ChartSectionIcon />
                      </span>
                      <div>
                        <h3 className="annual-leave-detail-section-title">
                          {t("annualLeave.monthlyBreakdown", {
                            defaultValue: "Thống kê theo tháng",
                          })}
                        </h3>
                        <p className="annual-leave-detail-section-subtitle">
                          {t("annualLeave.monthlyBreakdownSubtitle", {
                            defaultValue:
                              "Lịch sử nghỉ phép chi tiết trong năm {{year}}",
                            year: selectedYear,
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="annual-leave-detail-legend">
                      <span className="annual-leave-detail-legend-item annual-leave-detail-legend-pn">
                        {t("annualLeave.legendPn", {
                          defaultValue: "PN (1.0)",
                        })}
                      </span>
                      <span className="annual-leave-detail-legend-item annual-leave-detail-legend-half">
                        {t("annualLeave.legendHalfPn", {
                          defaultValue: "1/2 PN (0.5)",
                        })}
                      </span>
                    </div>
                  </div>

                  <div
                    className="annual-leave-detail-table-wrap"
                    ref={tableWrapRef}
                  >
                    <table className="annual-leave-detail-table">
                      <thead>
                        <tr>
                          <th>
                            {t("annualLeave.monthColumn", {
                              defaultValue: "Tháng",
                            })}
                          </th>
                          <th>PN</th>
                          <th>1/2 PN</th>
                          <th>
                            {t("annualLeave.monthTotal", {
                              defaultValue: "Tổng phép năm sử dụng",
                            })}
                          </th>
                          <th>
                            {t("annualLeave.daysColumn", {
                              defaultValue: "Chi tiết ngày nghỉ",
                            })}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleMonths.map((month) => {
                          const days = Array.isArray(month.days)
                            ? month.days
                            : [];
                          const hasData = monthHasUsage(month);
                          const isActive =
                            month.yearMonth === activeMonthKey && hasData;
                          const pnCount = month.pnCount ?? 0;
                          const halfPnCount = month.halfPnCount ?? 0;
                          const halfPnDeduction = halfPnCount * 0.5;

                          return (
                            <tr
                              key={month.yearMonth}
                              className={
                                [
                                  month.displayOnly
                                    ? "annual-leave-detail-row-display-only"
                                    : "",
                                  isActive
                                    ? "annual-leave-detail-row-active"
                                    : "",
                                ]
                                  .filter(Boolean)
                                  .join(" ") || undefined
                              }
                            >
                              <td className="annual-leave-detail-month">
                                <span className="annual-leave-detail-month-pill">
                                  {formatYearMonthVi(month.yearMonth)}
                                </span>
                                {month.displayOnly ? (
                                  <span className="annual-leave-detail-month-tag">
                                    {t("annualLeave.displayOnlyMonthTag", {
                                      defaultValue: "Lịch sử cũ",
                                    })}
                                  </span>
                                ) : null}
                              </td>
                              <td>
                                {pnCount > 0 ? (
                                  <span className="annual-leave-detail-count annual-leave-detail-count-pn">
                                    {pnCount}
                                  </span>
                                ) : (
                                  <span className="annual-leave-detail-count-empty">
                                    --
                                  </span>
                                )}
                              </td>
                              <td>
                                {halfPnCount > 0 ? (
                                  <span className="annual-leave-detail-count annual-leave-detail-count-half">
                                    {formatAnnualLeaveDecimal(halfPnDeduction)}
                                  </span>
                                ) : (
                                  <span className="annual-leave-detail-count-empty">
                                    --
                                  </span>
                                )}
                              </td>
                              <td className="annual-leave-detail-month-total">
                                <span
                                  className={`annual-leave-detail-total-pill ${
                                    hasData && !month.displayOnly
                                      ? "annual-leave-detail-total-pill-active"
                                      : ""
                                  }`}
                                >
                                  {month.displayOnly
                                    ? "—"
                                    : formatAnnualLeaveDecimal(
                                        month.totalDeduction ?? 0,
                                      )}
                                </span>
                              </td>
                              <td className="annual-leave-detail-days">
                                {days.length === 0 ? (
                                  <span className="annual-leave-detail-days-empty">
                                    {t("annualLeave.noMonthUsage", {
                                      defaultValue:
                                        "Không có dữ liệu nghỉ phép",
                                    })}
                                  </span>
                                ) : (
                                  <ul className="annual-leave-detail-day-list">
                                    {days.map((day) => (
                                      <li key={day.dateKey}>
                                        <button
                                          type="button"
                                          className={`annual-leave-detail-day-item annual-leave-detail-day-item-${day.type === "PN" ? "pn" : "half"}`}
                                          onClick={() =>
                                            setSelectedLeaveDay(day)
                                          }
                                          title={t(
                                            "annualLeave.leaveDayDetailOpenHint",
                                            {
                                              defaultValue:
                                                "Xem chi tiết điểm danh ngày {{date}}",
                                              date: formatDateKeyDayMonth(
                                                day.dateKey,
                                              ),
                                            },
                                          )}
                                        >
                                          {formatDateKeyDayMonth(day.dateKey)}
                                        </button>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="annual-leave-detail-section-footer">
                    {canExpandHistory || showAllHistory ? (
                      <button
                        type="button"
                        className="annual-leave-detail-history-link"
                        onClick={handleToggleHistory}
                      >
                        {showAllHistory
                          ? t("annualLeave.collapseHistory", {
                              defaultValue: "Thu gọn lịch sử",
                            })
                          : t("annualLeave.viewAllHistory", {
                              defaultValue: "Xem chi tiết tất cả lịch sử",
                            })}
                        <ExternalLinkIcon />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {createPortal(modalContent, document.body)}
      <AnnualLeaveEmployeeTimePopup
        open={workHoursOpen}
        onClose={() => setWorkHoursOpen(false)}
        row={summaryRow}
        year={selectedYear}
        empKey={empKey}
        attendanceRootPath={attendanceRootPath}
        throughDateKey={effectiveThroughDateKey}
        t={t}
      />
      <AnnualLeaveUsedDaysPopup
        open={usedDaysOpen}
        onClose={() => setUsedDaysOpen(false)}
        row={summaryRow}
        detail={yearDetail}
        year={selectedYear}
        empKey={empKey}
        throughDateKey={effectiveThroughDateKey}
        t={t}
      />
      <AnnualLeaveLeaveDayDetailPopup
        open={Boolean(selectedLeaveDay)}
        onClose={() => setSelectedLeaveDay(null)}
        row={summaryRow}
        leaveDay={selectedLeaveDay}
        empKey={empKey}
        attendanceRootPath={attendanceRootPath}
        throughDateKey={effectiveThroughDateKey}
        year={selectedYear}
        t={t}
      />
    </>
  );
}
