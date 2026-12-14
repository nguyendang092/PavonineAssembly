import React from "react";
import { useReportT } from "../../productionReport/useReportTranslation";
import { S90D_DEFECT_COLUMNS } from "../lib/s90dDefectColumns";
import S90dBilingualHeader from "./S90dBilingualHeader";

/**
 * Hai dòng tiêu đề dùng chung cho bảng nhập ca và bảng tổng hợp:
 *   [ Thông tin mã hàng ][ Số lượng & hiệu suất ][ Chi tiết lỗi ]
 *   [ cột thông tin…    ][ cột số lượng…        ][ các loại lỗi ]
 * @param {{ infoColumns: Array<{key,ko,vi,className?}>, qtyColumns: Array<{key,ko,vi,className?}> }} props
 */
export default function S90dBoardTableHead({ infoColumns, qtyColumns }) {
  const rt = useReportT();

  return (
    <thead>
      <tr className="s90d-head-group">
        <th colSpan={infoColumns.length} className="s90d-head-group-info">
          {rt("groupProductInfo", "Thông tin mã hàng")}
        </th>
        <th colSpan={qtyColumns.length} className="s90d-head-group-qty">
          {rt("groupQtyYield", "Số lượng & hiệu suất")}
        </th>
        <th colSpan={S90D_DEFECT_COLUMNS.length} className="s90d-head-group-defect">
          {rt("groupDefects", "Chi tiết lỗi")}
        </th>
      </tr>
      <tr className="s90d-head-cols">
        {infoColumns.map(({ key, ko, vi, className = "" }, index) => (
          <th
            key={key}
            className={`s90d-head-info ${className}${
              index === 0 ? " s90d-sticky-col" : ""
            }`}
          >
            <S90dBilingualHeader ko={ko} vi={vi} />
          </th>
        ))}
        {qtyColumns.map(({ key, ko, vi, className = "" }) => (
          <th key={key} className={`s90d-head-qty ${className}`}>
            <S90dBilingualHeader ko={ko} vi={vi} />
          </th>
        ))}
        {S90D_DEFECT_COLUMNS.map(({ key, ko, vi }) => (
          <th key={key} className="s90d-head-defect">
            <S90dBilingualHeader ko={ko} vi={vi} wrap />
          </th>
        ))}
      </tr>
    </thead>
  );
}
