import { memo } from "react";
import {
  LuClock,
  LuTriangleAlert,
  LuUserCheck,
  LuUsers,
  LuUserX,
} from "react-icons/lu";
import {
  formatDailyReportAbsentRate,
  getDailyReportAndonTier,
} from "./attendanceDailyReportStats";

/**
 * Thẻ KPI: màu chỉ nằm ở ô biểu tượng + vạch nhấn + thanh đo;
 * số liệu / chữ luôn dùng màu chữ hệ thống (dễ đọc, in ấn tốt).
 */
function MetricCard({ tone, icon: Icon, title, value, suffix, detail, meter, children }) {
  return (
    <article className={`adr-metric adr-metric--${tone}`}>
      <div className="adr-metric__head">
        <span className="adr-metric__icon" aria-hidden>
          <Icon />
        </span>
        <p className="adr-metric__title">{title}</p>
      </div>
      <p className="adr-metric__value">
        {value}
        {suffix ? <span className="adr-metric__suffix">{suffix}</span> : null}
      </p>
      {meter != null ? (
        <div
          className="adr-metric__meter"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(meter)}
        >
          <span style={{ width: `${Math.max(0, Math.min(100, meter))}%` }} />
        </div>
      ) : null}
      {detail ? <p className="adr-metric__detail">{detail}</p> : null}
      {children}
    </article>
  );
}

function AttendanceDailyReportMetrics({ metrics, labels }) {
  if (!metrics) return null;

  const {
    totalHeadcount,
    regularHeadcount,
    seasonalHeadcount,
    totalPresent,
    dayPresent,
    nightPresent,
    totalAbsent,
    totalPending,
    absenceRate,
    attentionCount,
    attentionLabels,
  } = metrics;

  const presentRate =
    totalHeadcount > 0 ? Math.min(100, (totalPresent / totalHeadcount) * 100) : 0;
  const absenceTier = getDailyReportAndonTier(absenceRate);

  return (
    <section className="adr-metrics" aria-label={labels.metricsAria}>
      <MetricCard
        tone="brand"
        icon={LuUsers}
        title={labels.metricsTotalHeadcount}
        value={totalHeadcount.toLocaleString()}
        detail={labels.metricsHeadcountDetail(regularHeadcount, seasonalHeadcount)}
      />
      <MetricCard
        tone="good"
        icon={LuUserCheck}
        title={labels.metricsPresent}
        value={totalPresent.toLocaleString()}
        suffix={` / ${totalHeadcount.toLocaleString()}`}
        meter={presentRate}
        detail={labels.metricsPresentDetail(dayPresent, nightPresent)}
      />
      <MetricCard
        tone={absenceTier === "ok" ? "neutral" : absenceTier}
        icon={LuUserX}
        title={labels.metricsAbsenceRate}
        value={formatDailyReportAbsentRate(absenceRate)}
        detail={labels.metricsAbsenceDetail(totalAbsent, totalPending)}
      >
        <span className={`adr-status adr-status--${absenceTier}`}>
          <span className="adr-status__dot" aria-hidden />
          {labels.tierLabel(absenceTier)}
        </span>
      </MetricCard>
      <MetricCard
        tone={totalPending > 0 ? "warn" : "neutral"}
        icon={LuClock}
        title={labels.metricsPending}
        value={totalPending.toLocaleString()}
        detail={labels.metricsPendingDetail}
      />
      <MetricCard
        tone={attentionCount > 0 ? "bad" : "neutral"}
        icon={LuTriangleAlert}
        title={labels.metricsAttention}
        value={String(attentionCount)}
        detail={attentionCount > 0 ? null : labels.metricsAttentionNone}
      >
        {attentionCount > 0 ? (
          <div className="adr-metric__chips">
            {attentionLabels.map((label) => (
              <span key={label} className="adr-metric__chip">
                {label}
              </span>
            ))}
          </div>
        ) : null}
      </MetricCard>
    </section>
  );
}

export default memo(AttendanceDailyReportMetrics);
