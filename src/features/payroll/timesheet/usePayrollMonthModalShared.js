/**
 * Phần chung của hai popup tháng trên trang lương (bảng chấm công tháng, giờ vào/ra tháng):
 * tháng đang xem, zoom lưu localStorage, mở form sửa ô ngày (kèm kiểm quyền), meta từng ngày.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  buildBaseEmployeesForDay,
  buildPayrollMonthDayCellFormRecord,
} from "@/domain/hr/buildPayrollDayFromRaw";
import { canEditPayrollMonthTimesheetGridCell } from "@/config/featurePermissions";
import {
  formatPayrollMonthWeekday3,
  resolvePayrollMonthDayEmployee,
} from "@/features/payroll/timesheet/payrollMonthlyGridData";
import {
  isPayrollMonthlyTimesheetSundayLikeDay,
  payrollMonthlyTimesheetDayBodyBgClass,
  payrollMonthlyTimesheetDayHeaderBgClass,
} from "@/features/payroll/timesheet/payrollMonthlyTimesheetGridStyle";
import {
  enumerateDateKeysInclusive,
  getFirstDayOfMonthKey,
  getLastDayOfMonthKey,
  parseLocalDateKey,
} from "@/utils/dateKey";

/** Tháng đang xem: về tháng của `anchorDateKey` mỗi lần mở / đổi ngày gốc. */
export function usePayrollMonthView({ open, anchorDateKey, displayLocale }) {
  const [viewMonthFirstKey, setViewMonthFirstKey] = useState(() =>
    getFirstDayOfMonthKey(anchorDateKey),
  );

  const monthRange = useMemo(() => {
    const first = getFirstDayOfMonthKey(viewMonthFirstKey);
    const last = getLastDayOfMonthKey(viewMonthFirstKey);
    const keys = enumerateDateKeysInclusive(first, last);
    return { first, last, keys };
  }, [viewMonthFirstKey]);

  const monthTitle = useMemo(() => {
    const d = parseLocalDateKey(monthRange.first);
    if (!d) return viewMonthFirstKey;
    return d.toLocaleDateString(displayLocale, {
      month: "long",
      year: "numeric",
    });
  }, [monthRange.first, viewMonthFirstKey, displayLocale]);

  useEffect(() => {
    if (!open) return;
    setViewMonthFirstKey(getFirstDayOfMonthKey(anchorDateKey));
  }, [open, anchorDateKey]);

  return { viewMonthFirstKey, setViewMonthFirstKey, monthRange, monthTitle };
}

function storeZoomIdx(storageKey, idx) {
  try {
    window.localStorage.setItem(storageKey, String(idx));
  } catch {
    /* ignore */
  }
}

/** Mức zoom theo bậc, lưu vào localStorage. */
export function usePersistedZoom({
  levels,
  defaultIdx,
  storageKey,
  readStored,
}) {
  const [zoomIdx, setZoomIdx] = useState(readStored);

  const bumpZoom = useCallback(
    (delta) => {
      setZoomIdx((i) => {
        const n = Math.max(0, Math.min(levels.length - 1, i + delta));
        storeZoomIdx(storageKey, n);
        return n;
      });
    },
    [levels, storageKey],
  );

  const resetZoom = useCallback(() => {
    setZoomIdx(defaultIdx);
    storeZoomIdx(storageKey, defaultIdx);
  }, [defaultIdx, storageKey]);

  return { zoomIdx, zoom: levels[zoomIdx], bumpZoom, resetZoom };
}

const CLOSED_DAY_CELL_FORM = {
  open: false,
  date: "",
  rowId: "",
  initial: null,
  employees: [],
};

/**
 * Form điểm danh mở từ một ô ngày của lưới tháng.
 * Đóng khi popup đóng hoặc đổi tháng. `isChunkEditable(chunk)` lọc ngày không cho sửa.
 */
export function usePayrollMonthDayCellEditor({
  open,
  viewMonthFirstKey,
  user,
  userRole,
  userDepartments,
  onAlert,
  tlPage,
  chunkByDate,
  repById,
  isChunkEditable,
}) {
  const [form, setForm] = useState(CLOSED_DAY_CELL_FORM);

  useEffect(() => {
    setForm(CLOSED_DAY_CELL_FORM);
  }, [open, viewMonthFirstKey]);

  const setDayCellFormOpen = useCallback((next) => {
    setForm((prev) => ({
      ...prev,
      open: typeof next === "function" ? next(prev.open) : next,
    }));
  }, []);

  /** Đóng form và bỏ dữ liệu ban đầu của lần mở trước. */
  const closeDayCellForm = useCallback(() => {
    setForm((prev) => ({ ...prev, open: false, initial: null }));
  }, []);

  const openDayCellEditor = useCallback(
    (dateKey, rowId) => {
      if (!user) {
        onAlert?.({
          show: true,
          type: "error",
          message: tlPage(
            "monthlyTimesheetLoginToEdit",
            "Đăng nhập để chỉnh sửa điểm danh.",
          ),
        });
        return;
      }
      const ch = chunkByDate.get(dateKey);
      if (!ch || (isChunkEditable && !isChunkEditable(ch))) return;
      const rep = repById.get(rowId);
      if (!rep) return;
      const dayEmp = resolvePayrollMonthDayEmployee(ch, rowId, rep);
      const baseEmps = buildBaseEmployeesForDay(ch);
      const dayEmps =
        baseEmps.length > 0
          ? baseEmps
          : Array.isArray(ch.employees)
            ? ch.employees
            : [];
      const formInitial = buildPayrollMonthDayCellFormRecord({
        chunk: ch,
        rowId,
        rep,
        dayEmp,
      });
      const canEditCell = canEditPayrollMonthTimesheetGridCell({
        loading: false,
        user,
        rep,
        rowDayEmp: dayEmp,
        userRole,
        userDepartments,
      });
      if (!canEditCell) {
        onAlert?.({
          show: true,
          type: "error",
          message: dayEmp
            ? tlPage(
                "monthlyTimesheetNoEditPermission",
                "Bạn không có quyền sửa nhân viên này.",
              )
            : tlPage(
                "monthlyTimesheetNoAddPermission",
                "Bạn không có quyền thêm điểm danh cho bộ phận này.",
              ),
        });
        return;
      }
      setForm({
        open: true,
        date: dateKey,
        rowId: rowId ?? "",
        initial: formInitial,
        employees: dayEmps,
      });
    },
    [
      user,
      chunkByDate,
      repById,
      userRole,
      userDepartments,
      onAlert,
      tlPage,
      isChunkEditable,
    ],
  );

  return {
    dayCellFormOpen: form.open,
    dayCellFormDate: form.date,
    dayCellFormRowId: form.rowId,
    dayCellFormInitial: form.initial,
    dayCellFormEmployees: form.employees,
    setDayCellFormOpen,
    closeDayCellForm,
    openDayCellEditor,
  };
}

/** Meta từng ngày trong tháng cho đầu cột / nền ô (dùng chung hai lưới tháng). */
export function buildPayrollMonthDayMeta(monthKeys, chunkByDate) {
  return monthKeys.map((dateKey) => {
    const parsedDate = parseLocalDateKey(dateKey);
    const chunk = chunkByDate.get(dateKey);
    return {
      dateKey,
      parsedDate,
      dayOfMonth: parsedDate ? parsedDate.getDate() : "",
      weekdayLabel: formatPayrollMonthWeekday3(parsedDate),
      isSundayLike: isPayrollMonthlyTimesheetSundayLikeDay(parsedDate, chunk),
      chunk,
      headerBg: payrollMonthlyTimesheetDayHeaderBgClass(parsedDate, chunk),
      bodyBg: payrollMonthlyTimesheetDayBodyBgClass(parsedDate, chunk),
    };
  });
}
