import { memo, useCallback, useMemo, useRef, useState } from "react";
import { formatDailyReportAbsentRate } from "./attendanceDailyReportStats";

/** Thứ tự cố định: hiện diện → vắng/phép → chưa điểm danh (màu trạng thái, kèm chú thích). */
const SEGMENTS = [
  { key: "present", labelKey: "legendPresent" },
  { key: "absent", labelKey: "legendAbsent" },
  { key: "pending", labelKey: "legendPending" },
];

/** Nhãn số bên trong đoạn chỉ khi đoạn đủ rộng (≈ % chiều dài trục). */
const INLINE_LABEL_MIN_PCT = 7;

/**
 * Biểu đồ thanh xếp chồng theo công đoạn: mỗi thanh = tổng NS (cả 2 loại × 2 ca),
 * chia Hiện diện / Vắng-phép / Chưa điểm danh. Cùng thang đo để so quy mô giữa công đoạn.
 */
function AttendanceDailyReportOverview({ overview, labels }) {
  const containerRef = useRef(null);
  const [tip, setTip] = useState(null);

  const maxTotal = useMemo(
    () => overview.reduce((max, row) => Math.max(max, row.total), 0),
    [overview],
  );

  const showTip = useCallback((event, row, segKey) => {
    const box = containerRef.current?.getBoundingClientRect();
    if (!box) return;
    setTip({
      processId: row.processId,
      segKey,
      x: event.clientX - box.left,
      y: event.clientY - box.top,
    });
  }, []);

  const hideTip = useCallback(() => setTip(null), []);

  const tipRow = tip ? overview.find((row) => row.processId === tip.processId) : null;

  return (
    <section className="adr-overview" aria-label={labels.overviewTitle}>
      <header className="adr-overview__head">
        <div>
          <h2 className="adr-section-title">{labels.overviewTitle}</h2>
          <p className="adr-section-subtitle">{labels.overviewSubtitle}</p>
        </div>
        <ul className="adr-legend" aria-label={labels.legendAria}>
          {SEGMENTS.map((seg) => (
            <li key={seg.key} className="adr-legend__item">
              <span className={`adr-legend__swatch adr-seg--${seg.key}`} aria-hidden />
              {labels[seg.labelKey]}
            </li>
          ))}
        </ul>
      </header>

      <div className="adr-overview__chart" ref={containerRef} onMouseLeave={hideTip}>
        <div className="adr-overview__cols" aria-hidden>
          <span>{labels.process}</span>
          <span />
          <span className="adr-overview__col-num">{labels.headcount}</span>
          <span className="adr-overview__col-status">{labels.absenceRate}</span>
        </div>
        {overview.map((row) => {
          const widthPct = maxTotal > 0 ? (row.total / maxTotal) * 100 : 0;
          const summary = labels.overviewRowAria(row);
          return (
            <div key={row.processId} className="adr-overview__row" role="group" aria-label={summary}>
              <div className="adr-overview__label">
                <span className="adr-overview__ko">{row.labelKo}</span>
                <span className="adr-overview__en">{row.labelEn}</span>
              </div>
              <div className="adr-overview__track">
                {row.total > 0 ? (
                  <div className="adr-overview__bar" style={{ width: `${widthPct}%` }}>
                    {SEGMENTS.map((seg) => {
                      const value = row[seg.key];
                      if (!value) return null;
                      const segPct = (value / row.total) * widthPct;
                      return (
                        <span
                          key={seg.key}
                          className={`adr-overview__seg adr-seg--${seg.key}`}
                          style={{ flexGrow: value, flexBasis: 0 }}
                          onMouseEnter={(e) => showTip(e, row, seg.key)}
                          onMouseMove={(e) => showTip(e, row, seg.key)}
                        >
                          {segPct >= INLINE_LABEL_MIN_PCT ? (
                            <span className="adr-overview__seg-label">{value}</span>
                          ) : null}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <span className="adr-overview__empty">{labels.overviewNoStaff}</span>
                )}
              </div>
              <span className="adr-overview__total">{row.total}</span>
              <span className={`adr-status adr-status--${row.tier}`}>
                <span className="adr-status__dot" aria-hidden />
                {formatDailyReportAbsentRate(row.absentRate)}
              </span>
            </div>
          );
        })}

        {tip && tipRow ? (
          <div
            className="adr-tooltip"
            role="tooltip"
            style={{ left: tip.x, top: tip.y }}
          >
            <p className="adr-tooltip__title">{tipRow.labelKo}</p>
            {SEGMENTS.map((seg) => (
              <p
                key={seg.key}
                className={`adr-tooltip__line${seg.key === tip.segKey ? " is-active" : ""}`}
              >
                <span className={`adr-legend__swatch adr-seg--${seg.key}`} aria-hidden />
                <span className="adr-tooltip__name">{labels[seg.labelKey]}</span>
                <span className="adr-tooltip__value">
                  {tipRow[seg.key]}
                  {tipRow.total > 0
                    ? ` · ${formatDailyReportAbsentRate((tipRow[seg.key] / tipRow.total) * 100)}`
                    : ""}
                </span>
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default memo(AttendanceDailyReportOverview);
