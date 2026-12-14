import React, { memo, useMemo, useState } from "react";
import { useProductionReportContext } from "../../productionReport/ProductionReportContext";
import { useReportT } from "../../productionReport/useReportTranslation";
import { useProcessLabel } from "../../productionReport/useProcessLabel";
import { S90D_DEFECT_COLUMNS } from "../lib/s90dDefectColumns";
import {
  formatS90dPctCell,
  formatS90dQtyCell,
  formatS90dYieldPct,
  formatShiftLineLabel,
  formatShortDateLabel,
  formatS90dTypeSlotLabel,
  formatS90dReportProductCode,
  resolveS90dTotalYieldPct,
} from "../lib/s90dDisplayUtils";
import { codeSlotCssTone, isTrackedCodeSlot } from "../lib/s90dEntryBoardSpecs";
import { isLateShiftSlot } from "../lib/s90dShiftSlots";
import S90dBoardHeader from "./S90dBoardHeader";
import S90dBoardTableHead from "./S90dBoardTableHead";
import S90dDefectCell from "./S90dDefectCell";
import S90dKpiCards from "./S90dKpiCards";

const INFO_COLUMNS = [
  { key: "date", ko: "일자", vi: "Ngày", className: "s90d-col-date" },
  { key: "line", ko: "line 구분", vi: "Line", className: "s90d-col-line" },
  { key: "product", ko: "모델명", vi: "Mã hàng", className: "s90d-col-product" },
  { key: "process", ko: "공정", vi: "Công đoạn", className: "s90d-col-process" },
];
const CODE_SLOT_COLUMN = {
  key: "codeSlot",
  ko: "타입",
  vi: "Type",
  className: "s90d-col-code-slot",
};
const QTY_COLUMNS = [
  { key: "total", ko: "총수량", vi: "Tổng SL", className: "s90d-col-total-qty" },
  { key: "ok", ko: "양품수량", vi: "SL đạt", className: "s90d-col-ok" },
  { key: "ng", ko: "불량수량", vi: "SL NG", className: "s90d-col-ng" },
  { key: "yield", ko: "수율", vi: "Tỷ lệ đạt", className: "s90d-col-yield" },
  { key: "ngRate", ko: "불량율", vi: "Tỷ lệ NG", className: "s90d-col-ng-rate" },
];

const ShiftRow = memo(function ShiftRow({
  row,
  shortDate,
  totalNgQty,
  useDash,
  editable = false,
  onShiftFieldChange,
  showCodeSlotColumn = false,
  defaultCodeSlot = null,
  displayProductCode = "",
}) {
  const rt = useReportT();
  const processLabelOf = useProcessLabel();
  const isTotal = row.isTotal;
  const isPercent = row.isPercent;
  const canEdit = editable && !isTotal && !isPercent;
  const shiftSlot = row.shiftSlot;

  const trClass = isTotal
    ? "s90d-row-total"
    : isPercent
      ? "s90d-row-percent"
      : "s90d-row-shift";

  const processLabel = isTotal
    ? rt("totalLabel", "TOTAL")
    : isPercent
      ? ""
      : processLabelOf(row.process);

  const classificationLabel = isTotal
    ? rt("totalLabel", "TOTAL")
    : isPercent
      ? ""
      : row.classification
        ? processLabelOf(row.classification)
        : processLabel;

  const processCellLabel =
    !isPercent && classificationLabel && classificationLabel !== processLabel
      ? `${processLabel} / ${classificationLabel}`
      : processLabel;

  let dateCell = shortDate;
  let lineCell = formatShiftLineLabel(row.shiftSlot);

  if (isTotal) {
    dateCell = shortDate;
    lineCell = `${rt("totalLabel", "TOTAL")}/${rt("tabTotal", "Tổng")}`;
  } else if (isPercent) {
    dateCell = "";
    lineCell = rt("defectRateRowLabel", "Tỷ lệ theo tổng SL →");
  }

  const codeSlot = row.codeSlot ?? defaultCodeSlot;
  const codeSlotLabel =
    showCodeSlotColumn && !isPercent && codeSlot
      ? formatS90dTypeSlotLabel(codeSlot)
      : "";

  return (
    <tr className={trClass}>
      <td className="s90d-sticky-col s90d-col-date">{dateCell}</td>
      <td className="s90d-col-line">{lineCell}</td>
      <td
        className="s90d-col-product"
        title={isPercent ? undefined : displayProductCode || row.productCode}
      >
        {isPercent ? "" : displayProductCode || row.productCode}
      </td>
      {showCodeSlotColumn ? (
        <td
          className={`s90d-col-code-slot${
            codeSlotCssTone(codeSlot)
              ? ` s90d-col-code-slot--${codeSlotCssTone(codeSlot)}`
              : ""
          }`}
        >
          {codeSlotLabel}
        </td>
      ) : null}
      <td className="s90d-col-process">
        {isPercent ? "" : processCellLabel}
      </td>
      <td className="s90d-num s90d-col-total-qty">
        {isPercent ? "" : formatS90dQtyCell(row.totalQty, false, useDash)}
      </td>
      <td className="s90d-num s90d-col-ok">
        {canEdit ? (
          <input
            type="number"
            min="0"
            step="1"
            className="s90d-cell-input"
            value={row.okQty || ""}
            onChange={(e) =>
              onShiftFieldChange?.(shiftSlot, "okQty", e.target.value)
            }
          />
        ) : isPercent ? (
          ""
        ) : (
          formatS90dQtyCell(row.okQty, false, useDash)
        )}
      </td>
      <td className={`s90d-num s90d-col-ng ${isTotal ? "s90d-ng-total" : ""}`}>
        {isPercent ? "" : formatS90dQtyCell(row.ngQty, false, useDash)}
      </td>
      <td className="s90d-num s90d-col-yield">
        {isPercent
          ? ""
          : formatS90dYieldPct(
              isTotal ? resolveS90dTotalYieldPct(row) : row.yieldPct,
              useDash ? "-" : "0%",
            )}
      </td>
      <td
        className={`s90d-num s90d-col-ng-rate ${isTotal ? "s90d-ng-total" : ""}`}
      >
        {isPercent ? "" : formatS90dPctCell(row.ngRatePct, useDash)}
      </td>
      {S90D_DEFECT_COLUMNS.map(({ key }) => (
        <S90dDefectCell
          key={key}
          defectKey={key}
          qty={row.defects[key] ?? 0}
          imageUrl={row.defectImages?.[key] ?? ""}
          isPercent={isPercent}
          useDash={useDash && !isPercent}
          editable={canEdit}
          onQtyChange={
            canEdit
              ? (value) => onShiftFieldChange?.(shiftSlot, key, value)
              : undefined
          }
          highlight={
            !isPercent &&
            isTotal &&
            (key === "scratch" || key === "dent") &&
            (row.defects[key] ?? 0) > 0
          }
          totalNgQty={totalNgQty}
        />
      ))}
    </tr>
  );
});

export default memo(function S90dProcessShiftTable({
  processSummary,
  dateKey = "",
  boardLabel = "",
  boardIndex = 1,
  boardCount = 1,
  useDash = true,
  editable = false,
  onShiftFieldChange,
}) {
  const rt = useReportT();
  const processLabelOf = useProcessLabel();
  const { id: reportId } = useProductionReportContext();
  const [lateShiftsExpanded, setLateShiftsExpanded] = useState(false);
  const totalRow = processSummary.totalRow;
  const totalNgQty = totalRow?.ngQty ?? 0;
  const processLabel = processLabelOf(processSummary.process);
  const shortDate = formatShortDateLabel(
    dateKey,
    processSummary.dateLabel?.replace(/월\s*/g, "/").replace(/일/g, "") ?? "",
  );
  const productCode =
    processSummary.shiftRows?.[0]?.productCode ??
    totalRow?.productCode ??
    "S90D";
  const displayProductCode = formatS90dReportProductCode(
    productCode,
    processSummary.viewGroup,
  );
  const codeSlot = processSummary.codeSlot;
  const showCodeSlotColumn = isTrackedCodeSlot(codeSlot);
  const tableTitle = codeSlot
    ? `${displayProductCode} · ${formatS90dTypeSlotLabel(codeSlot)}`
    : displayProductCode || boardLabel || productCode;

  const { primaryShiftRows, lateShiftRows } = useMemo(() => {
    const primary = [];
    const late = [];
    for (const row of processSummary.shiftRows ?? []) {
      if (isLateShiftSlot(row.shiftSlot)) {
        late.push(row);
      } else {
        primary.push(row);
      }
    }
    return { primaryShiftRows: primary, lateShiftRows: late };
  }, [processSummary.shiftRows]);

  const renderShiftRow = (row) => (
    <ShiftRow
      key={`${processSummary.process}-${row.shiftSlot}`}
      row={row}
      shortDate={shortDate}
      totalNgQty={totalNgQty}
      useDash={useDash}
      editable={editable}
      onShiftFieldChange={
        row.isTotal || row.isPercent ? undefined : onShiftFieldChange
      }
      showCodeSlotColumn={showCodeSlotColumn}
      defaultCodeSlot={codeSlot}
      displayProductCode={displayProductCode}
    />
  );

  return (
    <article
      className={`s90d-board-card${
        codeSlotCssTone(codeSlot)
          ? ` s90d-board-card--code${codeSlotCssTone(codeSlot)}`
          : ""
      }`}
    >
      <S90dBoardHeader
        title={processLabel}
        tag={boardCount > 1 ? `${boardIndex}/${boardCount}` : ""}
        meta={[
          { label: rt("metaDate", "Ngày"), value: shortDate },
          { label: rt("metaProductCode", "Mã hàng"), value: tableTitle },
        ]}
      />

      <S90dKpiCards totalRow={totalRow} />

      {lateShiftRows.length > 0 ? (
        <div className="s90d-table-toolbar">
          <button
            type="button"
            className="s90d-expand-shifts-btn"
            aria-expanded={lateShiftsExpanded}
            onClick={() => setLateShiftsExpanded((expanded) => !expanded)}
          >
            {lateShiftsExpanded
              ? rt("collapseLateShifts", "Ẩn ca 22~24 trở xuống")
              : rt("expandLateShifts", "Hiện ca 22~24, 00~03, 03~05, 05~08")}
          </button>
        </div>
      ) : null}

      <div className="s90d-table-wrap">
        <table
          className={`s90d-board-table s90d-shift-table${
            reportId === "s95h" ? " s90d-shift-table--wide-product" : ""
          }`}
        >
          <colgroup>
            <col className="s90d-col-date" />
            <col className="s90d-col-line" />
            <col className="s90d-col-product" />
            {showCodeSlotColumn ? <col className="s90d-col-code-slot" /> : null}
            <col className="s90d-col-process" />
            <col className="s90d-col-total-qty" />
            <col className="s90d-col-ok" />
            <col className="s90d-col-ng" />
            <col className="s90d-col-yield" />
            <col className="s90d-col-ng-rate" />
            {S90D_DEFECT_COLUMNS.map(({ key }) => (
              <col key={key} className="s90d-col-defect" />
            ))}
          </colgroup>
          <S90dBoardTableHead
            infoColumns={
              showCodeSlotColumn
                ? [...INFO_COLUMNS.slice(0, 3), CODE_SLOT_COLUMN, INFO_COLUMNS[3]]
                : INFO_COLUMNS
            }
            qtyColumns={QTY_COLUMNS}
          />
          <tbody>
            {primaryShiftRows.map(renderShiftRow)}
            {lateShiftsExpanded ? lateShiftRows.map(renderShiftRow) : null}
            {totalRow ? renderShiftRow(totalRow) : null}
            {processSummary.percentRow
              ? renderShiftRow(processSummary.percentRow)
              : null}
          </tbody>
        </table>
      </div>
    </article>
  );
});
