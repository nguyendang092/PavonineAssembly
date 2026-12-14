import { ANNUAL_LEAVE_EMP } from "./annualLeaveFields";
import {
  computeAnnualLeaveTotals,
  parseAnnualLeaveNumber,
} from "./annualLeaveCalculated";

function mergeProfileFields(row, raw) {
  if (!raw) return row;
  return {
    ...row,
    [ANNUAL_LEAVE_EMP.FULL_NAME]:
      raw[ANNUAL_LEAVE_EMP.FULL_NAME] ?? row[ANNUAL_LEAVE_EMP.FULL_NAME],
    [ANNUAL_LEAVE_EMP.SUB_DEPARTMENT]:
      raw[ANNUAL_LEAVE_EMP.SUB_DEPARTMENT] ??
      row[ANNUAL_LEAVE_EMP.SUB_DEPARTMENT],
  };
}

function buildStoredAnnualLeaveDetailDisplayRow(
  row,
  yearRowRaw,
  selectedYear,
  throughDateKey,
) {
  const totals = computeAnnualLeaveTotals(yearRowRaw, selectedYear, {
    asOfDateKey: throughDateKey,
  });

  return {
    ...mergeProfileFields(row, yearRowRaw),
    [ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_CURRENT_YEAR]: parseAnnualLeaveNumber(
      yearRowRaw[ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_CURRENT_YEAR],
    ),
    [ANNUAL_LEAVE_EMP.TOTAL_ANNUAL_LEAVE]:
      totals[ANNUAL_LEAVE_EMP.TOTAL_ANNUAL_LEAVE],
    [ANNUAL_LEAVE_EMP.BALANCE]: totals[ANNUAL_LEAVE_EMP.BALANCE],
    [ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_USED]:
      parseAnnualLeaveNumber(yearRowRaw[ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_USED]) ??
      parseAnnualLeaveNumber(row[ANNUAL_LEAVE_EMP.ANNUAL_LEAVE_USED]),
  };
}

/** Hàng hiển thị nhanh — không quét điểm danh (dùng ngay khi mở modal). */
export function buildAnnualLeaveDetailDisplayRowSnapshot({
  row,
  yearRowRaw,
  selectedYear,
  openYear,
  throughDateKey = null,
}) {
  if (!row) return null;
  if (!yearRowRaw) return row;

  const sameAsOpenYear = Number(selectedYear) === Number(openYear);
  if (
    sameAsOpenYear &&
    row[ANNUAL_LEAVE_EMP.TOTAL_ANNUAL_LEAVE] != null &&
    row[ANNUAL_LEAVE_EMP.BALANCE] != null
  ) {
    return mergeProfileFields(row, yearRowRaw);
  }

  return buildStoredAnnualLeaveDetailDisplayRow(
    row,
    yearRowRaw,
    selectedYear,
    throughDateKey,
  );
}

