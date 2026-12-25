import { Link } from "react-router-dom";
import { ANNUAL_LEAVE_EMP } from "./annualLeaveFields";
import {
  formatAnnualLeaveDecimal,
  parseAnnualLeaveNumber,
} from "./annualLeaveCalculated";
import {
  annualLeavePathForDateKey,
  attendanceListPathForAnnualLeaveYear,
} from "./annualLeaveCrossLinks";

/**
 * Phần phụ của popup chi tiết phép năm: sidebar nhân viên, thẻ tổng hợp, icon, helper định dạng.
 * Tách từ AnnualLeaveUsageDetailModal.jsx.
 */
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

export {
  AnnualLeaveDetailSidebar,
  formatDateKeyDayMonth,
  formatYearMonthVi,
  normalizeUsageDetailMonths,
  formatSummaryDayCount,
  monthHasUsage,
  ANNUAL_LEAVE_DETAIL_RECENT_MONTH_COUNT,
  CalendarCardIcon,
  BriefcaseCardIcon,
  ChecklistCardIcon,
  ChartSectionIcon,
  ExternalLinkIcon,
  SummaryCard,
};
