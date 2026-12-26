import {
  ANNUAL_LEAVE_EMP,
  ATTENDANCE_LEAVE_AGG_EMP,
  ATTENDANCE_LEAVE_AGG_ROOT,
} from "./fields.mjs";
import { roundAnnualLeaveHours } from "./deduction.mjs";

function normalizeLeaveAggMonthMap(rawMap) {
  if (!rawMap || typeof rawMap !== "object") return {};
  const out = {};
  for (const [monthKey, value] of Object.entries(rawMap)) {
    if (!/^(0[1-9]|1[0-2])$/.test(monthKey)) continue;
    const rounded = roundAnnualLeaveHours(Number(value ?? 0));
    if (rounded === 0) continue;
    out[monthKey] = rounded;
  }
  return out;
}

export function leaveAggMonthMapToMonthlyArray(monthMap) {
  return Array.from({ length: 12 }, (_, index) => {
    const monthKey = String(index + 1).padStart(2, "0");
    return roundAnnualLeaveHours(Number(monthMap?.[monthKey] ?? 0));
  });
}

export async function loadLeaveAggEmpNode(db, year, empKey) {
  const snap = await db
    .ref(`${ATTENDANCE_LEAVE_AGG_ROOT}/${year}/${empKey}`)
    .get();
  return snap.val();
}

export function buildMonthlyRowFromLeaveAggNode(aggNode) {
  const monthMap = normalizeLeaveAggMonthMap(
    aggNode?.[ATTENDANCE_LEAVE_AGG_EMP.DEDUCTION_BY_MONTH],
  );
  return leaveAggMonthMapToMonthlyArray(monthMap);
}

export { ANNUAL_LEAVE_EMP };
