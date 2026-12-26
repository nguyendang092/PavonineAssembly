/**
 * Giấy tờ tăng ca trên trang lương: vào sớm, ra sau 17:30, đêm (22:00–05:00).
 * Danh sách đủ điều kiện, popup xác nhận (tự mở khi còn NV vào sớm chưa chọn), lưu vào meta ngày.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  canConfirmOtPaperworkForEmployee,
  isAdminAccess,
} from "@/config/authRoles";
import { db, ref, update } from "@/services/firebase";
import { pickPayrollEmployeeDayFields } from "@/domain/hr/payrollEmployeeFields";
import {
  ATTENDANCE_DAY_META_KEY,
  ATTENDANCE_DAY_META_EARLY_OT_KEY,
  ATTENDANCE_DAY_META_LATE_OT_KEY,
  ATTENDANCE_DAY_META_NIGHT_OT_KEY,
  normalizeEarlyOtPaperworkMap,
  normalizeLateOtPaperworkMap,
  normalizeNightOtPaperworkMap,
} from "@/domain/hr/dayMeta";
import {
  getOvertimeHoursFromGioRa,
  isEarlyArrivalForPaperworkOvertime,
  isNightOtPaperworkEligible,
  isNightShiftCaLamViec,
} from "@/domain/hr/workingHours";
import {
  readEarlyOtSessionSuppressed,
  writeEarlyOtSessionSuppressed,
} from "@/features/payroll/payrollEarlyOtSession";

/** Sắp NV theo STT (thời vụ ưu tiên `sttThoiVu`), STT trống xuống cuối. */
export function sortEmployeesAscForPopup(rows) {
  return [...rows].sort((a, b) => {
    const aStt = Number(a?.sttThoiVu ?? a?.stt);
    const bStt = Number(b?.sttThoiVu ?? b?.stt);
    const aSttNorm = Number.isFinite(aStt) ? aStt : Number.POSITIVE_INFINITY;
    const bSttNorm = Number.isFinite(bStt) ? bStt : Number.POSITIVE_INFINITY;
    return aSttNorm - bSttNorm;
  });
}

export function usePayrollOtPaperwork({
  attendanceRootPath,
  selectedDate,
  user,
  userRole,
  userDepartments,
  canConfirmOt,
  employees,
  earlyOtMap,
  lateOtExcludedMap,
  nightOtMap,
  isOffDay,
  isHolidayDay,
  isCompensatoryDay,
  tlPage,
  setAlert,
}) {
  const canConfirmOtForEmployee = useCallback(
    (employee) =>
      canConfirmOtPaperworkForEmployee({
        user,
        userRole,
        userDepartments,
        employee,
      }),
    [user, userRole, userDepartments],
  );

  const [earlyOtModalOpen, setEarlyOtModalOpen] = useState(false);
  const [earlyOtSuppressed, setEarlyOtSuppressed] = useState(false);
  const [earlyOtSessionSuppressed, setEarlyOtSessionSuppressed] =
    useState(false);
  /** `"pending"` — chỉ NV chưa chọn; `"all"` — tất cả NV đủ điều kiện (mở từ nút toolbar). */
  const [earlyOtModalMode, setEarlyOtModalMode] = useState("pending");
  const [earlyOtSaving, setEarlyOtSaving] = useState(false);
  const [lateOtModalOpen, setLateOtModalOpen] = useState(false);
  const [nightOtModalOpen, setNightOtModalOpen] = useState(false);
  const [nightOtSaving, setNightOtSaving] = useState(false);
  const [lateOtModalMode, setLateOtModalMode] = useState("pending");
  const [lateOtSaving, setLateOtSaving] = useState(false);

  useEffect(() => {
    setEarlyOtSuppressed(false);
    setEarlyOtModalMode("pending");
    setEarlyOtModalOpen(false);
    setLateOtModalMode("pending");
    setLateOtModalOpen(false);
    setNightOtModalOpen(false);
  }, [selectedDate]);

  useEffect(() => {
    setEarlyOtSessionSuppressed(readEarlyOtSessionSuppressed(user?.uid));
  }, [user?.uid]);

  /**
   * Ghi từng NV một đường dẫn `_meta/{field}/{empId}` (không ghi đè cả map): Security Rules
   * kiểm bộ phận của chính NV đó, nên Manager chỉ xác nhận được NV bộ phận mình.
   */
  const mergeOtPaperworkMeta = useCallback(
    async (metaFieldKey, normalizeMap, updates) => {
      const metaRef = ref(
        db,
        `${attendanceRootPath}/${selectedDate}/${ATTENDANCE_DAY_META_KEY}`,
      );
      const raw = updates ?? {};
      const normalized = normalizeMap(raw);
      const patch = {};
      for (const empId of Object.keys(raw)) {
        // null = bỏ đánh dấu (xoá khoá); còn lại chuẩn hoá về boolean như khi đọc.
        const value = raw[empId] === null ? null : normalized[empId];
        if (value !== undefined) patch[`${metaFieldKey}/${empId}`] = value;
      }
      if (Object.keys(patch).length === 0) return;
      await update(metaRef, patch);
    },
    [attendanceRootPath, selectedDate],
  );

  const mergeEarlyOt = useCallback(
    (updates) =>
      mergeOtPaperworkMeta(
        ATTENDANCE_DAY_META_EARLY_OT_KEY,
        normalizeEarlyOtPaperworkMap,
        updates,
      ),
    [mergeOtPaperworkMeta],
  );

  const mergeLateOt = useCallback(
    (updates) =>
      mergeOtPaperworkMeta(
        ATTENDANCE_DAY_META_LATE_OT_KEY,
        normalizeLateOtPaperworkMap,
        updates,
      ),
    [mergeOtPaperworkMeta],
  );

  const mergeNightOt = useCallback(
    (updates) =>
      mergeOtPaperworkMeta(
        ATTENDANCE_DAY_META_NIGHT_OT_KEY,
        normalizeNightOtPaperworkMap,
        updates,
      ),
    [mergeOtPaperworkMeta],
  );

  /** Manager chỉ xác nhận TC trong bộ phận; Admin/HR toàn công ty. */
  const otPaperworkScopeEmployees = useMemo(() => {
    if (isAdminAccess(user, userRole)) return employees;
    return employees.filter((e) => canConfirmOtForEmployee(e));
  }, [employees, user, userRole, canConfirmOtForEmployee]);

  const filterOtPaperworkUpdates = useCallback(
    (updates) => {
      if (isAdminAccess(user, userRole)) return updates;
      const out = {};
      for (const [id, val] of Object.entries(updates)) {
        const emp = employees.find((e) => e.id === id);
        if (emp && canConfirmOtForEmployee(emp)) out[id] = val;
      }
      return out;
    },
    [user, userRole, employees, canConfirmOtForEmployee],
  );

  /** Vào sớm (ca ngày ≤ 06:40 / ca đêm 15:00–18:40) — hiện nút «Xác nhận tăng ca». */
  const earlyOtEligibleEmployees = useMemo(
    () =>
      sortEmployeesAscForPopup(
        otPaperworkScopeEmployees.filter((e) => {
          const { timeIn, shiftCode } = pickPayrollEmployeeDayFields(e);
          return isEarlyArrivalForPaperworkOvertime(timeIn, shiftCode);
        }),
      ),
    [otPaperworkScopeEmployees],
  );

  const pendingEarlyOtEmployees = useMemo(
    () => earlyOtEligibleEmployees.filter((e) => !(e.id in earlyOtMap)),
    [earlyOtEligibleEmployees, earlyOtMap],
  );

  /** Ra sau 17:30 (ca ngày) — mặc định vẫn tính TC; popup dùng để đánh dấu KHÔNG tăng ca. */
  const lateOtEligibleEmployees = useMemo(
    () =>
      sortEmployeesAscForPopup(
        otPaperworkScopeEmployees.filter((e) => {
          const { shiftCode, timeOut } = pickPayrollEmployeeDayFields(e);
          if (isNightShiftCaLamViec(shiftCode)) return false;
          const ot = getOvertimeHoursFromGioRa(timeOut);
          return Number.isFinite(ot) && ot > 0;
        }),
      ),
    [otPaperworkScopeEmployees],
  );

  const pendingLateOtEmployees = useMemo(
    () => lateOtEligibleEmployees.filter((e) => !(e.id in lateOtExcludedMap)),
    [lateOtEligibleEmployees, lateOtExcludedMap],
  );

  /** Giờ vào 22:00–05:00 — xác nhận hệ số ×2.7. */
  const nightOtEligibleEmployees = useMemo(
    () =>
      sortEmployeesAscForPopup(
        otPaperworkScopeEmployees.filter((e) => {
          const { timeIn } = pickPayrollEmployeeDayFields(e);
          return isNightOtPaperworkEligible(timeIn);
        }),
      ),
    [otPaperworkScopeEmployees],
  );

  const nightOtInitialChecked = useCallback(
    (id) => !!nightOtMap[id],
    [nightOtMap],
  );

  const lateOtModalRows = useMemo(() => {
    if (lateOtModalMode === "all") return lateOtEligibleEmployees;
    return pendingLateOtEmployees;
  }, [lateOtModalMode, lateOtEligibleEmployees, pendingLateOtEmployees]);

  const lateOtInitialChecked = useCallback(
    (id) => {
      if (lateOtModalMode === "pending") return false;
      return !!lateOtExcludedMap[id];
    },
    [lateOtModalMode, lateOtExcludedMap],
  );

  const earlyOtModalRows = useMemo(() => {
    if (earlyOtModalMode === "all") return earlyOtEligibleEmployees;
    return pendingEarlyOtEmployees;
  }, [earlyOtModalMode, earlyOtEligibleEmployees, pendingEarlyOtEmployees]);

  const earlyOtInitialChecked = useCallback(
    (id) => {
      if (earlyOtModalMode === "pending") return false;
      return !!earlyOtMap[id];
    },
    [earlyOtModalMode, earlyOtMap],
  );

  useEffect(() => {
    if (earlyOtModalMode === "all") return;
    if (earlyOtSuppressed || earlyOtSessionSuppressed) {
      if (earlyOtModalOpen) setEarlyOtModalOpen(false);
      return;
    }
    if (isOffDay || isHolidayDay || isCompensatoryDay) {
      if (earlyOtModalOpen && earlyOtModalMode === "pending") {
        setEarlyOtModalOpen(false);
      }
      return;
    }
    if (pendingEarlyOtEmployees.length > 0) {
      setEarlyOtModalMode("pending");
      setEarlyOtModalOpen(true);
    } else if (earlyOtModalOpen) {
      setEarlyOtModalOpen(false);
    }
  }, [
    isOffDay,
    isHolidayDay,
    isCompensatoryDay,
    earlyOtSuppressed,
    earlyOtSessionSuppressed,
    pendingEarlyOtEmployees,
    earlyOtModalOpen,
    earlyOtModalMode,
  ]);

  const openEarlyOtModal = useCallback((mode = "all") => {
    setEarlyOtModalMode(mode);
    setEarlyOtModalOpen(true);
  }, []);

  const openLateOtModal = useCallback((mode = "all") => {
    setLateOtModalMode(mode);
    setLateOtModalOpen(true);
  }, []);

  const openNightOtModal = useCallback(() => {
    setNightOtModalOpen(true);
  }, []);

  const handleNightOtSave = useCallback(
    async (updates) => {
      if (!canConfirmOt) {
        setAlert({
          show: true,
          type: "error",
          message: tlPage(
            "otPaperworkSaveForbidden",
            "Chỉ Admin / HR / quản lý bộ phận được xác nhận tăng ca.",
          ),
        });
        return;
      }
      setNightOtSaving(true);
      try {
        await mergeNightOt(filterOtPaperworkUpdates(updates));
        setNightOtModalOpen(false);
      } catch (err) {
        setAlert({
          show: true,
          type: "error",
          message: tlPage(
            "nightOtSaveError",
            "Không lưu được xác nhận tăng ca đêm. Kiểm tra kết nối hoặc quyền ghi.",
            { error: err?.message || String(err) },
          ),
        });
      } finally {
        setNightOtSaving(false);
      }
    },
    [canConfirmOt, filterOtPaperworkUpdates, mergeNightOt, tlPage, setAlert],
  );

  const handleEarlyOtSave = useCallback(
    async (updates, { suppressSession } = {}) => {
      if (!canConfirmOt) {
        setAlert({
          show: true,
          type: "error",
          message: tlPage(
            "otPaperworkSaveForbidden",
            "Chỉ Admin / HR / quản lý bộ phận được xác nhận tăng ca.",
          ),
        });
        return;
      }
      setEarlyOtSaving(true);
      try {
        await mergeEarlyOt(filterOtPaperworkUpdates(updates));
        setEarlyOtModalOpen(false);
        setEarlyOtModalMode("pending");
        setEarlyOtSuppressed(false);
        if (suppressSession) {
          setEarlyOtSessionSuppressed(true);
          writeEarlyOtSessionSuppressed(user?.uid, true);
        }
      } catch (err) {
        setAlert({
          show: true,
          type: "error",
          message: tlPage(
            "earlyOtSaveError",
            "Không lưu được giấy tăng ca lên Firebase. Kiểm tra kết nối hoặc quyền ghi.",
            { error: err?.message || String(err) },
          ),
        });
      } finally {
        setEarlyOtSaving(false);
      }
    },
    [
      canConfirmOt,
      filterOtPaperworkUpdates,
      mergeEarlyOt,
      tlPage,
      user?.uid,
      setAlert,
    ],
  );

  const handleEarlyOtDismiss = useCallback(
    ({ suppressSession } = {}) => {
      setEarlyOtModalOpen(false);
      setEarlyOtSuppressed(true);
      setEarlyOtModalMode("pending");
      if (suppressSession) {
        setEarlyOtSessionSuppressed(true);
        writeEarlyOtSessionSuppressed(user?.uid, true);
      }
    },
    [user?.uid],
  );

  const handleLateOtSave = useCallback(
    async (updates) => {
      if (!canConfirmOt) {
        setAlert({
          show: true,
          type: "error",
          message: tlPage(
            "otPaperworkSaveForbidden",
            "Chỉ Admin / HR / quản lý bộ phận được xác nhận tăng ca.",
          ),
        });
        return;
      }
      setLateOtSaving(true);
      try {
        await mergeLateOt(filterOtPaperworkUpdates(updates));
        setLateOtModalOpen(false);
        setLateOtModalMode("pending");
      } catch (err) {
        setAlert({
          show: true,
          type: "error",
          message: tlPage(
            "lateOtSaveError",
            "Không lưu được giấy tăng ca (sau 17:30). Kiểm tra kết nối hoặc quyền ghi.",
            { error: err?.message || String(err) },
          ),
        });
      } finally {
        setLateOtSaving(false);
      }
    },
    [canConfirmOt, filterOtPaperworkUpdates, mergeLateOt, tlPage, setAlert],
  );

  const handleLateOtDismiss = useCallback(() => {
    setLateOtModalOpen(false);
    setLateOtModalMode("pending");
  }, []);

  return {
    earlyOtModalOpen,
    earlyOtSaving,
    lateOtModalOpen,
    nightOtModalOpen,
    setNightOtModalOpen,
    nightOtSaving,
    lateOtSaving,
    earlyOtEligibleEmployees,
    lateOtEligibleEmployees,
    nightOtEligibleEmployees,
    nightOtInitialChecked,
    lateOtModalRows,
    lateOtInitialChecked,
    earlyOtModalRows,
    earlyOtInitialChecked,
    openEarlyOtModal,
    openLateOtModal,
    openNightOtModal,
    handleNightOtSave,
    handleEarlyOtSave,
    handleEarlyOtDismiss,
    handleLateOtSave,
    handleLateOtDismiss,
  };
}
