import React, { memo } from "react";

/**
 * Dải 3 thẻ số liệu dùng chung cho tab "Theo ngày", "Tổng" và các tab nhập công đoạn.
 * @param {{ items: Array<{ id: string, tone: "total"|"ng"|"rate"|"progress",
 *   label: string, value: React.ReactNode, hint?: React.ReactNode }> }} props
 */
function S90dStatStrip({ items }) {
  return (
    <div className="s90d-daily-month-stats">
      {items.map(({ id, tone, label, value, hint }) => (
        <article
          key={id}
          className={`s90d-daily-stat-card s90d-daily-stat-card--${tone}`}
        >
          <p className="s90d-daily-stat-label">{label}</p>
          <p className={`s90d-daily-stat-value s90d-daily-stat-value--${tone}`}>
            {value}
          </p>
          {hint ? <p className="s90d-daily-stat-hint">{hint}</p> : null}
        </article>
      ))}
    </div>
  );
}

export default memo(S90dStatStrip);
