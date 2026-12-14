import React, { memo } from "react";
import { useReportT } from "../../productionReport/useReportTranslation";

/**
 * Đầu thẻ bảng sản lượng dùng chung (tab Tổng, Theo ngày, nhập công đoạn):
 *   BẢNG SẢN LƯỢNG                         NGÀY 14/12  MÃ HÀNG S90D   [Tải hình]
 *   PRESS  (1/2)
 */
function S90dBoardHeader({ title, tag = "", meta = [], actions = null }) {
  const rt = useReportT();

  return (
    <header className="s90d-board-head">
      <div className="s90d-board-head-main">
        <p className="s90d-board-eyebrow">{rt("boardTitle", "BẢNG SẢN LƯỢNG")}</p>
        <h3 className="s90d-board-title">
          {title}
          {tag ? <span className="s90d-board-tag">{tag}</span> : null}
        </h3>
      </div>

      <dl className="s90d-board-meta">
        {meta.map(({ label, value }) => (
          <div key={label} className="s90d-meta-chip">
            <dt className="s90d-meta-label">{label}</dt>
            <dd className="s90d-meta-value">{value}</dd>
          </div>
        ))}
      </dl>

      {actions ? (
        <div className="s90d-board-head-actions dashboard-no-print">{actions}</div>
      ) : null}
    </header>
  );
}

export default memo(S90dBoardHeader);
