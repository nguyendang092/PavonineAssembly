import React, { memo } from "react";
import { useProductionReportContext } from "../../productionReport/ProductionReportContext";
import { useReportT } from "../../productionReport/useReportTranslation";
import { useProcessLabel } from "../../productionReport/useProcessLabel";
import { S90D_DEFECT_COLUMNS } from "../lib/s90dDefectColumns";
import {
  aggregateBoardRowsByProductGroup,
  formatS90dUncappedPct,
  formatS90dQtyCell,
  formatS90dYieldPct,
  resolveS90dChainYieldPct,
  resolveS90dCumulativeYieldPct,
} from "../lib/s90dDisplayUtils";
import {
  formatS95hEfficiencyPct,
  resolveS95hEfficiencyPct,
  resolveS95hTargetQty,
} from "../lib/s95hProcessTargets";
import S90dBoardTableHead from "./S90dBoardTableHead";
import S90dDefectCell from "./S90dDefectCell";

const INFO_COLUMNS = [
  { key: "date", ko: "일자", vi: "Ngày", className: "s90d-col-date" },
  { key: "product", ko: "모델명", vi: "Mã hàng", className: "s90d-col-product" },
  { key: "process", ko: "공정", vi: "Công đoạn", className: "s90d-col-process" },
];
const TARGET_COLUMN = {
  key: "target",
  ko: "목표",
  vi: "Mục tiêu",
  className: "s90d-col-target",
};
const EFFICIENCY_COLUMN = {
  key: "efficiency",
  ko: "효율",
  vi: "Hiệu suất",
  className: "s90d-col-efficiency",
};
const TOTAL_COLUMN = { key: "total", ko: "총수량", vi: "Tổng SL", className: "s90d-col-total-qty" };
const OK_COLUMN = { key: "ok", ko: "양품수량", vi: "SL đạt", className: "s90d-col-ok" };
const TAIL_QTY_COLUMNS = [
  { key: "yield", ko: "수율", vi: "Tỷ lệ đạt", className: "s90d-col-yield" },
  { key: "cumulative", ko: "직진율", vi: "Tỷ lệ đạt thẳng", className: "s90d-col-cumulative" },
  { key: "ng", ko: "불량수량", vi: "SL NG", className: "s90d-col-ng" },
  { key: "ngRate", ko: "불량율", vi: "Tỷ lệ NG", className: "s90d-col-ng-rate" },
];
const QTY_COLUMNS = [TOTAL_COLUMN, OK_COLUMN, ...TAIL_QTY_COLUMNS];
const QTY_COLUMNS_WITH_TARGET = [
  TARGET_COLUMN,
  TOTAL_COLUMN,
  OK_COLUMN,
  EFFICIENCY_COLUMN,
  ...TAIL_QTY_COLUMNS,
];

const SummaryProcessRow = memo(function SummaryProcessRow({
  row,
  dateLabel,
  processLabel,
  processKey = "",
  totalNgQty,
  isBoardSubRow = false,
  showTargetCols = false,
  targetDayCount = 1,
  processes = [],
}) {
  const rt = useReportT();
  const isTotal = row.isTotal;
  const isPercent = row.isPercent;

  const trClass = isTotal
    ? "s90d-row-total"
    : isPercent
      ? "s90d-row-percent"
      : isBoardSubRow
        ? "s90d-row-shift s90d-row-board-sub"
        : "s90d-row-shift";

  let dateCell = dateLabel;
  let productCell = row.productCode ?? "";
  let processCell = processLabel;

  if (isTotal) {
    processCell = rt("totalLabel", "TOTAL");
  } else if (isPercent) {
    dateCell = "";
    productCell = rt("defectRateRowLabel", "Tỷ lệ theo tổng SL →");
    processCell = "";
  } else if (isBoardSubRow) {
    dateCell = "";
    productCell = String(row.productCode ?? row.label ?? "").trim();
    processCell = processLabel;
  }

  const chainYieldPct = resolveS90dChainYieldPct(row, { isTotal });
  const cumulativeYieldPct = resolveS90dCumulativeYieldPct(row, { isTotal });
  const targetQty =
    showTargetCols && !isPercent && !isBoardSubRow
      ? resolveS95hTargetQty(processKey, {
          dayCount: targetDayCount,
          isTotal,
          processes,
        })
      : null;
  const efficiencyPct =
    targetQty != null
      ? resolveS95hEfficiencyPct(row.okQty, targetQty)
      : null;

  return (
    <tr className={trClass}>
      <td className="s90d-sticky-col s90d-col-date">{dateCell}</td>
      <td
        className="s90d-col-product"
        title={
          isPercent ? undefined : String(productCell || "").trim() || undefined
        }
      >
        {productCell}
      </td>
      <td className="s90d-col-process">{processCell}</td>
      {showTargetCols ? (
        <td className="s90d-num s90d-col-target">
          {targetQty != null ? formatS90dQtyCell(targetQty, false, true) : ""}
        </td>
      ) : null}
      <td className="s90d-num s90d-col-total-qty">
        {isPercent ? "" : formatS90dQtyCell(row.totalQty, false, true)}
      </td>
      <td className="s90d-num s90d-col-ok">
        {isPercent ? "" : formatS90dQtyCell(row.okQty, false, true)}
      </td>
      {showTargetCols ? (
        <td className="s90d-num s90d-col-efficiency">
          {isPercent || targetQty == null
            ? ""
            : formatS95hEfficiencyPct(efficiencyPct)}
        </td>
      ) : null}
      <td className="s90d-num s90d-col-yield">
        {isPercent ? "" : formatS90dYieldPct(chainYieldPct, "-")}
      </td>
      <td className="s90d-num s90d-col-cumulative">
        {isPercent ? "" : formatS90dYieldPct(cumulativeYieldPct, "-")}
      </td>
      <td className={`s90d-num s90d-col-ng ${isTotal ? "s90d-ng-total" : ""}`}>
        {isPercent ? "" : formatS90dQtyCell(row.ngQty, false, true)}
      </td>
      <td
        className={`s90d-num s90d-col-ng-rate ${isTotal ? "s90d-ng-total" : ""}`}
      >
        {isPercent ? "" : formatS90dUncappedPct(row.ngRatePct, "-")}
      </td>
      {S90D_DEFECT_COLUMNS.map(({ key }) => (
        <S90dDefectCell
          key={key}
          defectKey={key}
          qty={row.defects?.[key] ?? 0}
          imageUrl={row.defectImages?.[key] ?? ""}
          isPercent={isPercent}
          useDash
          highlight={
            !isPercent &&
            isTotal &&
            (key === "scratch" || key === "dent") &&
            (row.defects?.[key] ?? 0) > 0
          }
          totalNgQty={totalNgQty}
        />
      ))}
    </tr>
  );
});

function renderSummaryProcessDetailRows({
  processDetails,
  dateLabel,
  productCode,
  totalNgQty,
  processLabelOf,
  keepCodeSlots = false,
  showTargetCols = false,
  targetDayCount = 1,
  processes = [],
}) {
  return processDetails.flatMap((detail) => {
    const { process, processRow, boardRows = [] } = detail;
    const processLabel = processLabelOf(process);
    const aggregatedBoardRows = aggregateBoardRowsByProductGroup(boardRows, {
      keepCodeSlots,
    });
    const hasMultipleBoards =
      keepCodeSlots && aggregatedBoardRows.length >= 2;
    const summaryRow = {
      ...processRow,
      productCode: productCode || processRow.productCode,
    };

    return (
      <React.Fragment key={`${process}`}>
        <SummaryProcessRow
          row={summaryRow}
          dateLabel={dateLabel}
          processLabel={processLabel}
          processKey={process}
          totalNgQty={totalNgQty}
          showTargetCols={showTargetCols}
          targetDayCount={targetDayCount}
          processes={processes}
        />
        {hasMultipleBoards
          ? aggregatedBoardRows.map((boardRow) => (
              <SummaryProcessRow
                key={`${process}-${boardRow.boardId}`}
                row={{
                  ...boardRow,
                  defects: boardRow.defects ?? {},
                  defectImages: boardRow.defectImages ?? {},
                }}
                dateLabel={dateLabel}
                processLabel={processLabel}
                processKey={process}
                totalNgQty={totalNgQty}
                isBoardSubRow
                showTargetCols={showTargetCols}
                targetDayCount={targetDayCount}
                processes={processes}
              />
            ))
          : null}
      </React.Fragment>
    );
  });
}

export default function S90dSummaryProcessTable({
  processDetails = [],
  totalRow = null,
  percentRow = null,
  dateLabel = "",
  productCode = "",
  targetDayCount = 1,
  showTargetCols = false,
}) {
  const processLabelOf = useProcessLabel();
  const {
    usesProductSubCodes,
    codeSlotLabelPrefix,
    processes = [],
  } = useProductionReportContext();
  const keepCodeSlots =
    Boolean(usesProductSubCodes) && codeSlotLabelPrefix === "";
  const totalNgQty = totalRow?.ngQty ?? 0;

  return (
    <div className="s90d-table-wrap">
      <table className="s90d-board-table s90d-summary-table">
        <S90dBoardTableHead
          infoColumns={INFO_COLUMNS}
          qtyColumns={showTargetCols ? QTY_COLUMNS_WITH_TARGET : QTY_COLUMNS}
        />
        <tbody>
          {renderSummaryProcessDetailRows({
            processDetails,
            dateLabel,
            productCode,
            totalNgQty,
            processLabelOf,
            keepCodeSlots,
            showTargetCols,
            targetDayCount,
            processes,
          })}
          {totalRow ? (
            <SummaryProcessRow
              row={totalRow}
              dateLabel={dateLabel}
              processLabel=""
              totalNgQty={totalNgQty}
              showTargetCols={showTargetCols}
              targetDayCount={targetDayCount}
              processes={processes}
            />
          ) : null}
          {percentRow ? (
            <SummaryProcessRow
              row={percentRow}
              dateLabel={dateLabel}
              processLabel=""
              totalNgQty={totalNgQty}
              showTargetCols={showTargetCols}
              targetDayCount={targetDayCount}
              processes={processes}
            />
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
