import React from "react";

/** Tiêu đề cột song ngữ: dòng tiếng Hàn nhỏ phía trên, tiếng Việt đậm phía dưới. */
export default function S90dBilingualHeader({ ko, vi, wrap = false }) {
  return (
    <div
      className={`s90d-bilingual-header${wrap ? " s90d-bilingual-header--wrap" : ""}`}
    >
      {ko ? <span className="s90d-th-ko">{ko}</span> : null}
      <span className="s90d-th-vi">{vi}</span>
    </div>
  );
}
