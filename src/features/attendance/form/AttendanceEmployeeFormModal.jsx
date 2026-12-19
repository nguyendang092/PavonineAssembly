import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { parseLocalDateKey } from "@/utils/dateKey";
import { useTranslation } from "react-i18next";
import { db, ref, update } from "@/services/firebase";
import {
  buildEmployeeAttendanceDayDocument,
  attendanceMnvStorageKey,
  formSliceForAttendanceDayDocument,
  mergeAttendanceDayNodeForPersist,
  buildAttendanceDayRootPersistUpdates,
  resolveAttendanceFormPersistTarget,
} from "@/domain/hr/employeeRecord";
import {
  canEditAttendanceForEmployee,
  canAddAttendanceForDepartment,
  canEditLunchOtForEmployee,
  canManageAttendanceOffHolidayDays,
  isAdminAccess,
} from "@/config/authRoles";
import {
  ATTENDANCE_LOAI_PHEP_OPTIONS,
  getAttendanceLeaveTypeColorCss,
  isAttendanceGioVaoClockTime,
  isAttendanceLoaiPhepAllowsClockTimes,
} from "@/domain/hr/gioVaoTypeOptions";
import { ATTENDANCE_CA_LAM_VIEC_OPTIONS } from "./attendanceCaLamViecOptions";
import { LUNCH_OT_HOUR_OPTIONS } from "@/domain/hr/workingHours";
import {
  normalizeDuocNghiBuForForm,
  isDuocNghiBuExplicitlyNo,
  isBoPhanChuaDung,
  normalizeBoPhanChuaDungForForm,
  isHoVaTenYellowHighlight,
  normalizeHoVaTenYellowHighlightForForm,
  isLeaveTypeCheckHighlight,
  normalizeLeaveTypeCheckForForm,
  employeeHasPayrollOvertimeHours,
  isLeaveTypeCheckFieldDisabled,
  isLeaveTypeCheckPurpleHighlight,
  isOtCheckFieldDisabled,
  isAttendanceHalfPnLeaveType,
} from "@/domain/hr/dayMeta";
import { isSeasonalAttendanceRoot } from "@/domain/hr/seasonalStt";
import { shouldClientSyncAnnualLeaveForAttendanceRoot } from "@/features/leave/annualLeaveClientSync";
import { annualLeaveYearFromDateKey } from "@/features/leave/annualLeaveBalanceLookup";
import { normalizeAttendanceGioiTinhValue } from "@/domain/hr/gender";
import {
  normalizeTimeForHtmlInput,
  canonicalAttendanceLoaiPhep,
  findGioVaoTypeOptionMatch,
} from "./attendanceGioVaoModalHelpers";
import {
  EMPLOYEE_REGIME,
  employeeRegimeFlagsFromSelectValue,
  getEmployeeRegimeSelectValue,
} from "@/domain/hr/employeeRegime";
import { ATTENDANCE_EMP } from "@/domain/hr/employeeFields";
import Button from "@/components/ui/Button";
import { LuEye, LuUserPen, LuUserPlus } from "react-icons/lu";
import ModalHeader from "@/components/ui/ModalHeader";
import {
  cx,
  inputClass,
  labelSmClass,
  modalBackdropClass,
  modalPanel,
} from "@/components/ui/uiClasses";

/**
 * Map legacy `includeTsNvInWorkingHours` + chuẩn hóa `loaiPhep` khi mở form từ snapshot.
 */
function applyLegacyIncludeTsNvAndCanonicalPhep(record) {
  const merged = { ...record };
  const legacyIncludeTsNv =
    String(merged.includeTsNvInWorkingHours ?? "")
      .trim()
      .toUpperCase() === "YES";
  if (legacyIncludeTsNv) {
    if (!merged.includeTapVuInWorkingHours) {
      merged.includeTapVuInWorkingHours = "YES";
    }
    if (!merged.includeThaiSanInWorkingHours) {
      merged.includeThaiSanInWorkingHours = "YES";
    }
  }
  let gioVao = String(merged[ATTENDANCE_EMP.TIME_IN] ?? "").trim();
  let gioRa = String(merged[ATTENDANCE_EMP.TIME_OUT] ?? "").trim();
  const loaiPhepCanon = canonicalAttendanceLoaiPhep(
    merged[ATTENDANCE_EMP.LEAVE_TYPE],
  );
  const allowsClockWithLeave =
    isAttendanceLoaiPhepAllowsClockTimes(loaiPhepCanon);
  let loaiPhep = loaiPhepCanon;
  if (isAttendanceGioVaoClockTime(gioVao) && !allowsClockWithLeave) {
    loaiPhep = "";
  }
  if (loaiPhep && !allowsClockWithLeave) {
    gioVao = "";
    gioRa = "";
  }
  return {
    ...merged,
    [ATTENDANCE_EMP.TIME_IN]: gioVao,
    [ATTENDANCE_EMP.TIME_OUT]: gioRa,
    [ATTENDANCE_EMP.LEAVE_TYPE]: loaiPhep,
  };
}

/** Dùng snapshot bảng thay `get()` trước khi sửa — giảm 1 round-trip Firebase. */
function attendanceExistingRawFromListRow(row) {
  if (!row || typeof row !== "object") return {};
  const raw = { ...row };
  delete raw.firebaseKey;
  return raw;
}

const EMPTY_EMPLOYEE_FORM = {
  id: "",
  [ATTENDANCE_EMP.STT]: "",
  [ATTENDANCE_EMP.MNV]: "",
  [ATTENDANCE_EMP.MVT]: "",
  [ATTENDANCE_EMP.EMPLOYEE_NAME]: "",
  [ATTENDANCE_EMP.GENDER]: "YES",
  [ATTENDANCE_EMP.JOIN_DATE]: "",
  [ATTENDANCE_EMP.CONTRACT_DATE]: "",
  [ATTENDANCE_EMP.DEPT_CODE]: "",
  [ATTENDANCE_EMP.DEPARTMENT]: "",
  [ATTENDANCE_EMP.TIME_IN]: "",
  [ATTENDANCE_EMP.LEAVE_TYPE]: "",
  [ATTENDANCE_EMP.TIME_OUT]: "",
  [ATTENDANCE_EMP.LUNCH_OT_HOURS]: "",
  [ATTENDANCE_EMP.DRIVER_OT_MINUTES]: "",
  [ATTENDANCE_EMP.DRIVER_NIGHT_OT_MINUTES]: "",
  [ATTENDANCE_EMP.SHIFT]: "",
  [ATTENDANCE_EMP.COMP_LEAVE_ALLOWED]: "",
  /** Firebase: `attendance/{ngày}/{key}/boPhanChuaDung` — `"YES"` = sai bộ phận. */
  [ATTENDANCE_EMP.DEPT_WRONG_FLAG]: "",
  /** Firebase: `hoVaTenNenVang` — `"YES"` = tô nền cả dòng (check tăng ca). */
  [ATTENDANCE_EMP.NAME_YELLOW_BG]: "",
  /** Firebase: `loaiPhepCheck` — `"YES"` = tô nền cả dòng (check loại phép). */
  [ATTENDANCE_EMP.LEAVE_TYPE_CHECK]: "",
  includeTapVuInWorkingHours: "",
  includeThaiSanInWorkingHours: "",
  includeTaiXeInWorkingHours: "",
  includeTaiXeTongInWorkingHours: "",
};

const employeeModalFieldClass = cx(inputClass, "font-medium");
const employeeModalSelectFieldClass = `${employeeModalFieldClass} appearance-none`;
const employeeModalLabelClass = labelSmClass;
const employeeModalOtRowFieldClass = `${employeeModalFieldClass} box-border appearance-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`;
const employeeModalOtRowColClass = "flex min-w-0 flex-col gap-0.5";
const employeeModalClearTimeButtonClass =
  "shrink-0 min-w-[4.25rem] rounded-lg border-2 border-slate-300 bg-slate-100 px-2 py-1 text-[10px] font-bold leading-tight text-slate-700 transition hover:bg-slate-200 disabled:pointer-events-none disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const LOAI_PHEP_OPTION_ELEMENTS = ATTENDANCE_LOAI_PHEP_OPTIONS.map(
  ({ value, shortLabel }) => (
    <option
      key={value}
      value={value}
      style={{ color: getAttendanceLeaveTypeColorCss(shortLabel) }}
    >
      {shortLabel} — {value}
    </option>
  ),
);

function buildAttendanceFormState(
  initialRecord,
  { dayIsCompensatory, attendanceRootPath },
) {
  if (!initialRecord || typeof initialRecord !== "object") {
    return { ...EMPTY_EMPLOYEE_FORM };
  }
  const merged = applyLegacyIncludeTsNvAndCanonicalPhep({
    ...EMPTY_EMPLOYEE_FORM,
    ...initialRecord,
    ...(initialRecord.id ? {} : { id: "" }),
  });
  merged.duocNghiBu = normalizeDuocNghiBuForForm(
    dayIsCompensatory,
    merged.duocNghiBu,
  );
  merged.boPhanChuaDung = normalizeBoPhanChuaDungForForm(merged.boPhanChuaDung);
  merged[ATTENDANCE_EMP.NAME_YELLOW_BG] =
    normalizeHoVaTenYellowHighlightForForm(
      merged[ATTENDANCE_EMP.NAME_YELLOW_BG],
    );
  merged[ATTENDANCE_EMP.LEAVE_TYPE_CHECK] = normalizeLeaveTypeCheckForForm(
    merged[ATTENDANCE_EMP.LEAVE_TYPE_CHECK],
  );
  if (isSeasonalAttendanceRoot(attendanceRootPath)) {
    merged.stt = merged.sttThoiVu ?? "";
    merged.gioiTinh =
      normalizeAttendanceGioiTinhValue(merged.gioiTinh) ||
      merged.gioiTinh ||
      "YES";
  }
  return merged;
}

/**
 * Modal thêm / cập nhật dòng điểm danh — chỉ ghi `attendance/{ngày}/{key}`.
 * Dùng chung Điểm danh NV và màn tính lương — `update()` nên mọi màn `onValue` đồng bộ.
 */
export default function AttendanceEmployeeFormModal({
  open,
  onClose,
  /** `null` = thêm mới; object (có `id`) = sửa */
  initialRecord,
  selectedDate,
  employees,
  user,
  userRole,
  userDepartments,
  onAlert,
  onSaved,
  attendanceRootPath = "attendance",
  /** Ngày đang sửa có cờ nghỉ bù trong OFF/Lễ/Nghỉ bù — mặc định «Có»; không cờ thì khóa «Không». */
  dayIsCompensatory = false,
  dayIsOffDay = false,
  dayIsHolidayDay = false,
  /** Chỉ xem — không cho sửa / lưu (vd. manager xem từ lưới tháng bảng lương). */
  readOnly = false,
  overlayZIndex,
}) {
  const { t, i18n } = useTranslation();
  const tl = useCallback(
    (key, defaultValue, options = {}) =>
      t(`attendanceList.${key}`, { defaultValue, ...options }),
    [t],
  );

  const isViewOnly = Boolean(readOnly);

  const formattedAttendanceDate = useMemo(() => {
    if (!selectedDate || !/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) return "";
    const d = parseLocalDateKey(selectedDate);
    if (!d) return selectedDate;
    const locale = i18n.language?.startsWith("ko") ? "ko-KR" : "vi-VN";
    return d.toLocaleDateString(locale, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }, [selectedDate, i18n.language]);

  const [form, setForm] = useState(() =>
    buildAttendanceFormState(initialRecord, {
      dayIsCompensatory,
      attendanceRootPath,
    }),
  );
  /** Khóa `attendance/{date}/{id}` khi sửa — giữ cố định khi form thay đổi */
  const [editAttendanceKey, setEditAttendanceKey] = useState(
    () => initialRecord?.id || null,
  );
  const [saving, setSaving] = useState(false);
  const skipFormInitEffectRef = useRef(true);

  /**
   * Chỉ reset form khi mở form / đổi người sửa / đổi ngày — không phụ thuộc `initialRecord`
   * theo tham chiếu (parent re-render) để tránh ghi đè dữ liệu đang chỉnh.
   */
  const formInitKey = useMemo(() => {
    if (!open) return "";
    if (initialRecord?.id) {
      return `edit:${String(initialRecord.id)}:${selectedDate}:c${dayIsCompensatory ? 1 : 0}`;
    }
    const addSeed =
      initialRecord?.mnv ||
      initialRecord?.monthEmployeeKey ||
      initialRecord?.hoVaTen ||
      "";
    return `add:${selectedDate}:${addSeed}:c${dayIsCompensatory ? 1 : 0}`;
  }, [
    open,
    initialRecord?.id,
    initialRecord?.mnv,
    initialRecord?.monthEmployeeKey,
    initialRecord?.hoVaTen,
    selectedDate,
    dayIsCompensatory,
  ]);

  useEffect(() => {
    if (!open) return;
    if (skipFormInitEffectRef.current) {
      skipFormInitEffectRef.current = false;
      return;
    }
    setForm(
      buildAttendanceFormState(initialRecord, {
        dayIsCompensatory,
        attendanceRootPath,
      }),
    );
    setEditAttendanceKey(initialRecord?.id || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initialRecord chỉ đọc khi formInitKey đổi
  }, [open, formInitKey]);

  useEffect(() => {
    if (!open) setSaving(false);
  }, [open]);

  const employeeRegimeSelectValue = getEmployeeRegimeSelectValue(form);
  const showDriverOtMinutesField =
    employeeRegimeSelectValue === EMPLOYEE_REGIME.TAIXE ||
    employeeRegimeSelectValue === EMPLOYEE_REGIME.TAIXETONG;

  const handleEmployeeRegimeChange = useCallback((e) => {
    const flags = employeeRegimeFlagsFromSelectValue(e.target.value);
    setForm((prev) => ({
      ...prev,
      ...flags,
    }));
  }, []);

  /** Combo đã khóa cuộn — không position:fixed lại body (gây giật layout cả biểu đồ). */
  useEffect(() => {
    if (!open || overlayZIndex) return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
    };
  }, [open, overlayZIndex]);

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }, []);

  const formTimeIn = form[ATTENDANCE_EMP.TIME_IN];
  const formTimeOut = form[ATTENDANCE_EMP.TIME_OUT];
  const formShift = form[ATTENDANCE_EMP.SHIFT];
  const formLeaveType = form[ATTENDANCE_EMP.LEAVE_TYPE];
  const formLunchOtHours = form[ATTENDANCE_EMP.LUNCH_OT_HOURS];
  const formDriverOtMinutes = form[ATTENDANCE_EMP.DRIVER_OT_MINUTES];
  const formDriverNightOtMinutes = form[ATTENDANCE_EMP.DRIVER_NIGHT_OT_MINUTES];

  const hasClockInTime = useMemo(
    () => isAttendanceGioVaoClockTime(formTimeIn),
    [formTimeIn],
  );

  /** Có loại phép (trừ VT, 1/2PN) → khóa giờ vào & giờ ra. */
  const clockTimesDisabled = useMemo(() => {
    const lp = String(formLeaveType ?? "").trim();
    return Boolean(lp) && !isAttendanceLoaiPhepAllowsClockTimes(lp);
  }, [formLeaveType]);

  const attendanceDayCtx = useMemo(
    () => ({
      isOffDay: dayIsOffDay,
      isHolidayDay: dayIsHolidayDay,
      isCompensatoryDay: dayIsCompensatory,
      dateKey: selectedDate,
    }),
    [dayIsOffDay, dayIsHolidayDay, dayIsCompensatory, selectedDate],
  );

  const formHasOvertimeHours = useMemo(
    () => employeeHasPayrollOvertimeHours(form, attendanceDayCtx),
    [form, attendanceDayCtx],
  );

  const otCheckOn = isHoVaTenYellowHighlight(
    form[ATTENDANCE_EMP.NAME_YELLOW_BG],
  );
  const leaveTypeCheckOn = isLeaveTypeCheckHighlight(
    form[ATTENDANCE_EMP.LEAVE_TYPE_CHECK],
  );
  const leaveTypeCheckDisabled = isLeaveTypeCheckFieldDisabled({
    otCheck: otCheckOn,
    leaveType: form[ATTENDANCE_EMP.LEAVE_TYPE],
    isViewOnly,
  });
  const otCheckFieldDisabled = isOtCheckFieldDisabled({
    leaveType: form[ATTENDANCE_EMP.LEAVE_TYPE],
    hasOvertimeHours: formHasOvertimeHours,
    isViewOnly,
  });
  const leaveTypeCheckPurplePreview = isLeaveTypeCheckPurpleHighlight({
    otCheck: otCheckOn,
    leaveTypeCheck: leaveTypeCheckOn,
    leaveType: form[ATTENDANCE_EMP.LEAVE_TYPE],
    hasOvertimeHours: formHasOvertimeHours,
  });

  useEffect(() => {
    if (!open || isViewOnly) return;
    setForm((prev) => {
      if (!isHoVaTenYellowHighlight(prev[ATTENDANCE_EMP.NAME_YELLOW_BG])) {
        return prev;
      }
      if (
        isAttendanceHalfPnLeaveType(prev[ATTENDANCE_EMP.LEAVE_TYPE]) &&
        !employeeHasPayrollOvertimeHours(prev, attendanceDayCtx)
      ) {
        return { ...prev, [ATTENDANCE_EMP.NAME_YELLOW_BG]: "" };
      }
      return prev;
    });
  }, [
    open,
    isViewOnly,
    formLeaveType,
    formTimeIn,
    formTimeOut,
    formLunchOtHours,
    formDriverOtMinutes,
    formDriverNightOtMinutes,
    formShift,
    attendanceDayCtx,
  ]);

  const handleGioVaoTimeInput = useCallback((e) => {
    const gioVao = e.target.value || "";
    setForm((prev) => ({
      ...prev,
      [ATTENDANCE_EMP.TIME_IN]: gioVao,
      ...(gioVao &&
      !isAttendanceLoaiPhepAllowsClockTimes(prev[ATTENDANCE_EMP.LEAVE_TYPE])
        ? { [ATTENDANCE_EMP.LEAVE_TYPE]: "" }
        : {}),
    }));
  }, []);

  const handleLoaiPhepSelect = useCallback(
    (e) => {
      const v = e.target.value;
      const loaiPhep = v === "" ? "" : canonicalAttendanceLoaiPhep(v);
      setForm((prev) => {
        const otOn = isHoVaTenYellowHighlight(
          prev[ATTENDANCE_EMP.NAME_YELLOW_BG],
        );
        const next = {
          ...prev,
          [ATTENDANCE_EMP.LEAVE_TYPE]: loaiPhep,
          ...(loaiPhep && !isAttendanceLoaiPhepAllowsClockTimes(loaiPhep)
            ? {
                [ATTENDANCE_EMP.TIME_IN]: "",
                [ATTENDANCE_EMP.TIME_OUT]: "",
              }
            : {}),
          ...(otOn && !String(loaiPhep ?? "").trim()
            ? { [ATTENDANCE_EMP.LEAVE_TYPE_CHECK]: "" }
            : {}),
        };
        if (
          otOn &&
          isAttendanceHalfPnLeaveType(loaiPhep) &&
          !employeeHasPayrollOvertimeHours(next, attendanceDayCtx)
        ) {
          next[ATTENDANCE_EMP.NAME_YELLOW_BG] = "";
        }
        return next;
      });
    },
    [attendanceDayCtx],
  );

  const notify = (alert) => {
    onAlert?.(alert);
  };

  const syncAnnualLeaveAfterAttendanceSave = (oldRecord, newLoaiPhep) => {
    if (!shouldClientSyncAnnualLeaveForAttendanceRoot(attendanceRootPath)) {
      return;
    }
    const year = annualLeaveYearFromDateKey(selectedDate);
    void import("@/features/leave/annualLeaveClientDaySync")
      .then(({ applyAnnualLeaveDeductionDelta }) =>
        applyAnnualLeaveDeductionDelta(db, {
          year,
          attendanceRootPath,
          updatedBy: user?.email ?? "",
          dateKey: selectedDate,
          oldRecord,
          newLoaiPhep,
        }),
      )
      .catch((err) => {
        console.error("annualLeaveClientDaySync failed:", err);
      });
  };

  const finishSaveSuccess = (
    messageKey,
    oldRecordForLeave,
    loaiPhepToSave,
    savePayload = null,
  ) => {
    setSaving(false);
    onClose();
    notify({
      show: true,
      type: "success",
      message: t(messageKey),
    });
    if (savePayload && typeof savePayload === "object") {
      onSaved?.(savePayload);
    } else {
      onSaved?.(selectedDate);
    }
    syncAnnualLeaveAfterAttendanceSave(oldRecordForLeave, loaiPhepToSave);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (readOnly || saving) return;
    if (!user) {
      notify({
        show: true,
        type: "error",
        message: t("attendanceList.pleaseLogin"),
      });
      return;
    }

    const storageKey = attendanceMnvStorageKey(form.mnv);
    if (!storageKey) {
      notify({
        show: true,
        type: "error",
        message: t("attendanceList.error"),
      });
      return;
    }

    try {
      setSaving(true);
      if (editAttendanceKey) {
        const existing =
          initialRecord?.id === editAttendanceKey
            ? initialRecord
            : employees.find((emp) => emp.id === editAttendanceKey);
        if (
          !existing ||
          !canEditAttendanceForEmployee({
            user,
            userRole,
            userDepartments,
            employee: existing,
          })
        ) {
          notify({
            show: true,
            type: "error",
            message: t("attendanceList.error"),
          });
          setSaving(false);
          return;
        }
        const existingRaw = attendanceExistingRawFromListRow(existing);
        const allowFullEdit = isAdminAccess(user, userRole);
        const loaiPhepToSave = canonicalAttendanceLoaiPhep(
          String(form[ATTENDANCE_EMP.LEAVE_TYPE] ?? "").trim(),
        );

        const sliceOverrides = {
          businessId: storageKey,
          [ATTENDANCE_EMP.LEAVE_TYPE]: loaiPhepToSave,
          boPhanChuaDung: normalizeBoPhanChuaDungForForm(form.boPhanChuaDung),
          ...(isSeasonalAttendance ? { sttThoiVu: form.stt } : {}),
        };
        if (!allowFullEdit) {
          sliceOverrides[ATTENDANCE_EMP.SHIFT] = form[ATTENDANCE_EMP.SHIFT];
        }

        const dayDoc = buildEmployeeAttendanceDayDocument({
          form: (() => {
            const slice = formSliceForAttendanceDayDocument(
              form,
              sliceOverrides,
            );
            delete slice[ATTENDANCE_EMP.ANNUAL_LEAVE_IMAGE_URL];
            delete slice[ATTENDANCE_EMP.OT_PAPERWORK_IMAGE_URL];
            if (!allowFullEdit) {
              delete slice[ATTENDANCE_EMP.NAME_YELLOW_BG];
              delete slice[ATTENDANCE_EMP.COMP_LEAVE_ALLOWED];
            }
            return slice;
          })(),
          existing: existingRaw,
          isSeasonal: isSeasonalAttendance,
        });
        const attendancePath = `${attendanceRootPath}/${selectedDate}/${editAttendanceKey}`;
        const persistedNode = mergeAttendanceDayNodeForPersist(
          existingRaw,
          dayDoc,
          editAttendanceKey,
          { seasonal: isSeasonalAttendance },
        );
        const updates = buildAttendanceDayRootPersistUpdates(
          attendancePath,
          existingRaw,
          persistedNode,
        );

        if (Object.keys(updates).length > 0) {
          await update(ref(db), updates);
        }
        finishSaveSuccess(
          "attendanceList.updateSuccess",
          {
            ...existingRaw,
            id: editAttendanceKey,
            mnv: form.mnv ?? existing.mnv,
          },
          loaiPhepToSave,
          {
            dateKey: selectedDate,
            firebaseKey: editAttendanceKey,
            persistedNode,
          },
        );
      } else {
        if (
          !canAddAttendanceForDepartment({
            user,
            userRole,
            userDepartments,
            boPhan: form.boPhan,
          })
        ) {
          notify({
            show: true,
            type: "error",
            message: t("attendanceList.error"),
          });
          setSaving(false);
          return;
        }
        const loaiPhepToSave = canonicalAttendanceLoaiPhep(
          String(form[ATTENDANCE_EMP.LEAVE_TYPE] ?? "").trim(),
        );
        const firebaseKeyPreview = resolveAttendanceFormPersistTarget({
          storageKey,
        });
        if (!firebaseKeyPreview) {
          notify({
            show: true,
            type: "error",
            message: t("attendanceList.error"),
          });
          setSaving(false);
          return;
        }
        const { firebaseKey } = firebaseKeyPreview;
        const existingFromList = employees.find(
          (row) => row.id === firebaseKey,
        );
        const existingRaw = existingFromList
          ? attendanceExistingRawFromListRow(existingFromList)
          : {};
        const addTarget = resolveAttendanceFormPersistTarget({
          storageKey,
          existingRaw,
        });
        const dayDoc = buildEmployeeAttendanceDayDocument({
          form: (() => {
            const slice = formSliceForAttendanceDayDocument(form, {
              businessId: storageKey,
              [ATTENDANCE_EMP.LEAVE_TYPE]: loaiPhepToSave,
              boPhanChuaDung: normalizeBoPhanChuaDungForForm(
                form.boPhanChuaDung,
              ),
              ...(isSeasonalAttendance ? { sttThoiVu: form.stt } : {}),
            });
            delete slice[ATTENDANCE_EMP.ANNUAL_LEAVE_IMAGE_URL];
            delete slice[ATTENDANCE_EMP.OT_PAPERWORK_IMAGE_URL];
            if (!isAdminAccess(user, userRole)) {
              delete slice[ATTENDANCE_EMP.NAME_YELLOW_BG];
              delete slice[ATTENDANCE_EMP.COMP_LEAVE_ALLOWED];
            }
            return slice;
          })(),
          existing: existingRaw,
          isSeasonal: isSeasonalAttendance,
        });
        const path = `${attendanceRootPath}/${selectedDate}/${firebaseKey}`;
        const persistedNode = mergeAttendanceDayNodeForPersist(
          addTarget?.mode === "add-merge" ? existingRaw : {},
          dayDoc,
          firebaseKey,
          { seasonal: isSeasonalAttendance },
        );

        const updates = buildAttendanceDayRootPersistUpdates(
          path,
          addTarget?.mode === "add-merge" ? existingRaw : null,
          persistedNode,
          { writeFullNode: addTarget?.mode !== "add-merge" },
        );
        if (Object.keys(updates).length > 0) {
          await update(ref(db), updates);
        }
        finishSaveSuccess(
          "attendanceList.addSuccess",
          { ...existingRaw, id: firebaseKey, mnv: form.mnv },
          loaiPhepToSave,
          {
            dateKey: selectedDate,
            firebaseKey,
            persistedNode,
          },
        );
      }
    } catch (err) {
      setSaving(false);
      notify({
        show: true,
        type: "error",
        message: t("attendanceList.error"),
      });
    }
  };

  if (!open) return null;

  const isSeasonalAttendance = isSeasonalAttendanceRoot(attendanceRootPath);
  const isEditMode = Boolean(editAttendanceKey);
  /** Sửa dòng: Admin / HR sửa toàn bộ; quản lý BP: loại phép, ca, chế độ NV (+ TC trưa Anodizing/Extrusion). */
  const isRestrictedEdit =
    isEditMode && !isAdminAccess(user, userRole) && !isViewOnly;
  const canEditCompensatoryLeave = canManageAttendanceOffHolidayDays(
    user,
    userRole,
  );
  const employeeBoPhanForPerm =
    String(form.boPhan ?? form[ATTENDANCE_EMP.DEPARTMENT] ?? "").trim() ||
    undefined;
  const canEditLunchOt = canEditLunchOtForEmployee({
    user,
    userRole,
    userDepartments,
    employee: { boPhan: employeeBoPhanForPerm },
  });
  const fieldsLocked = isViewOnly || isRestrictedEdit;
  const lunchOtLocked = isViewOnly || (isRestrictedEdit && !canEditLunchOt);
  const canEditOtCheck = isAdminAccess(user, userRole);

  return (
    <div
      className={cx(modalBackdropClass, "overflow-hidden overscroll-none")}
      style={{
        zIndex: overlayZIndex || "var(--z-modal-backdrop, 1200)",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="attendance-employee-form-title"
        className={modalPanel("mx-auto max-h-[92vh] max-w-[40rem]")}
      >
        <ModalHeader
          title={
            isViewOnly
              ? tl("viewEmployeeAttendance", "Xem điểm danh")
              : isEditMode
                ? tl("updateEmployee", "Cập nhật nhân viên")
                : tl("addEmployee", "Thêm nhân viên mới")
          }
          titleId="attendance-employee-form-title"
          icon={isViewOnly ? LuEye : isEditMode ? LuUserPen : LuUserPlus}
          tone={isEditMode && !isViewOnly ? "violet" : "info"}
          onClose={onClose}
        />
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-3 sm:px-5">
          {formattedAttendanceDate ? (
            <p
              className="mb-1.5 rounded-lg border border-indigo-200/80 bg-indigo-50/90 px-2 py-1 text-center text-xs font-bold text-slate-900 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-slate-100"
              aria-label={tl("attendanceDateLabel", "Ngày điểm danh")}
            >
              <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                {tl("attendanceDateLabel", "Ngày điểm danh")}
              </span>
              <span className="mx-1 text-indigo-400">·</span>
              <span className="tabular-nums">{formattedAttendanceDate}</span>
            </p>
          ) : null}
          {isViewOnly ? (
            <p className="mb-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-center text-[11px] font-semibold leading-snug text-sky-900 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-100">
              {tl(
                "viewOnlyAttendanceHint",
                "Chế độ chỉ xem — không thể chỉnh sửa hoặc lưu.",
              )}
            </p>
          ) : isRestrictedEdit ? (
            <p className="mb-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-center text-[11px] font-semibold leading-snug text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100">
              {tl(
                canEditLunchOt
                  ? "restrictedEditManagerHintWithLunchOt"
                  : "restrictedEditManagerHint",
                canEditLunchOt
                  ? "Bạn chỉ có thể sửa Loại phép, Ca làm việc, Chế độ nhân viên và Tăng ca trưa."
                  : "Bạn chỉ có thể sửa Loại phép, Ca làm việc và Chế độ nhân viên.",
              )}
            </p>
          ) : null}
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2"
          >
            <div className="sm:col-span-2">
              <label className={employeeModalLabelClass}>
                {tl("fullName", "Họ và tên")}
              </label>
              <input
                type="text"
                name="hoVaTen"
                value={form.hoVaTen}
                onChange={handleChange}
                required
                disabled={fieldsLocked}
                className={employeeModalFieldClass}
              />
            </div>
            <div className="sm:col-span-2 grid min-w-0 grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-3">
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("stt", "STT")}
                </label>
                <input
                  type="number"
                  name="stt"
                  value={form.stt}
                  onChange={handleChange}
                  disabled={fieldsLocked}
                  className={employeeModalFieldClass}
                />
              </div>
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("mnv", "MNV")} *
                </label>
                <input
                  type="text"
                  name="mnv"
                  value={form.mnv}
                  onChange={handleChange}
                  required
                  disabled={fieldsLocked}
                  className={employeeModalFieldClass}
                />
              </div>
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("mvt", "MVT")}
                </label>
                <input
                  type="text"
                  name="mvt"
                  value={form.mvt}
                  onChange={handleChange}
                  disabled={fieldsLocked}
                  className={employeeModalFieldClass}
                />
              </div>
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("gender", "Giới tính")}
                </label>
                <select
                  name="gioiTinh"
                  value={form.gioiTinh}
                  onChange={handleChange}
                  disabled={fieldsLocked}
                  className={employeeModalSelectFieldClass}
                >
                  <option value="YES">
                    {isSeasonalAttendance
                      ? tl("femaleLabel", "Nữ")
                      : t("attendanceList.female")}
                  </option>
                  <option value="NO">
                    {isSeasonalAttendance
                      ? tl("maleLabel", "Nam")
                      : t("attendanceList.male")}
                  </option>
                </select>
              </div>
            </div>
            <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:col-span-2 sm:gap-3">
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("joinDate", "Ngày vào làm")}
                </label>
                <input
                  type="date"
                  name="ngayVaoLam"
                  value={form.ngayVaoLam}
                  onChange={handleChange}
                  disabled={fieldsLocked}
                  className={`${employeeModalFieldClass} appearance-none`}
                />
              </div>
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("contractDateColumn", "Ngày HĐ")}
                </label>
                <input
                  type="date"
                  name="ngayHopDong"
                  value={form.ngayHopDong}
                  onChange={handleChange}
                  disabled={fieldsLocked}
                  className={`${employeeModalFieldClass} appearance-none`}
                />
              </div>
            </div>
            <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:col-span-2 sm:grid-cols-3 sm:gap-3">
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("employeeRegimeField", "Chế độ nhân viên")}
                </label>
                <select
                  value={employeeRegimeSelectValue}
                  onChange={handleEmployeeRegimeChange}
                  className={employeeModalSelectFieldClass}
                  disabled={isViewOnly}
                >
                  <option value="">
                    {tl("employeeRegimePlaceholder", "— Chọn —")}
                  </option>
                  <option value={EMPLOYEE_REGIME.TAPVU}>
                    {tl("employeeRegimeTapVu", "Tạp vụ")}
                  </option>
                  <option value={EMPLOYEE_REGIME.THAISAN}>
                    {tl("employeeRegimeThaiSan", "Thai sản")}
                  </option>
                  <option value={EMPLOYEE_REGIME.TAIXE}>
                    {tl("employeeRegimeTaiXe", "Tài xế")}
                  </option>
                  <option value={EMPLOYEE_REGIME.TAIXETONG}>
                    {tl("employeeRegimeTaiXeTong", "Tài xế tổng")}
                  </option>
                </select>
              </div>
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("departmentCode", "Mã BP")}
                </label>
                <input
                  type="text"
                  name="maBoPhan"
                  value={form.maBoPhan}
                  onChange={handleChange}
                  disabled={fieldsLocked}
                  className={employeeModalFieldClass}
                />
              </div>
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("departmentRequired", "Bộ phận")}
                </label>
                <input
                  type="text"
                  name="boPhan"
                  value={form.boPhan}
                  onChange={handleChange}
                  required
                  disabled={fieldsLocked}
                  className={employeeModalFieldClass}
                />
              </div>
            </div>
            <div className="grid min-w-0 grid-cols-1 gap-x-3 gap-y-2 sm:col-span-2 sm:grid-cols-2">
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("timeIn", "Giờ vào")}
                </label>
                <div className="flex min-w-0 flex-nowrap items-stretch gap-1.5 sm:gap-2">
                  <input
                    type="time"
                    value={
                      normalizeTimeForHtmlInput(form[ATTENDANCE_EMP.TIME_IN]) ||
                      ""
                    }
                    onChange={handleGioVaoTimeInput}
                    disabled={fieldsLocked || clockTimesDisabled}
                    className={`${employeeModalFieldClass} min-w-0 flex-1${
                      clockTimesDisabled ? " cursor-not-allowed opacity-60" : ""
                    }`}
                    aria-disabled={fieldsLocked || clockTimesDisabled}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        [ATTENDANCE_EMP.TIME_IN]: "",
                      }))
                    }
                    disabled={
                      fieldsLocked ||
                      clockTimesDisabled ||
                      !String(form[ATTENDANCE_EMP.TIME_IN] ?? "").trim()
                    }
                    className={employeeModalClearTimeButtonClass}
                    title={tl("timeInClearHint", "Xóa giờ vào (để trống)")}
                  >
                    {tl("clearTimeIn", "Xóa giờ vào")}
                  </button>
                </div>
                {clockTimesDisabled ? (
                  <p className="mt-0.5 text-[10px] leading-tight text-slate-600 dark:text-slate-400">
                    {tl(
                      "timeInDisabledWhenLeaveType",
                      "Đã chọn loại phép — xóa loại phép để nhập giờ vào/ra (trừ 1/2PN).",
                    )}
                  </p>
                ) : null}
              </div>
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("timeOut", "Giờ ra")}
                </label>
                <div className="flex min-w-0 flex-nowrap items-stretch gap-1.5 sm:gap-2">
                  <input
                    type="time"
                    name={ATTENDANCE_EMP.TIME_OUT}
                    value={
                      normalizeTimeForHtmlInput(
                        form[ATTENDANCE_EMP.TIME_OUT],
                      ) || ""
                    }
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        [ATTENDANCE_EMP.TIME_OUT]: e.target.value || "",
                      }))
                    }
                    disabled={fieldsLocked || clockTimesDisabled}
                    className={`${employeeModalFieldClass} min-w-0 flex-1${
                      clockTimesDisabled ? " cursor-not-allowed opacity-60" : ""
                    }`}
                    aria-disabled={fieldsLocked || clockTimesDisabled}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        [ATTENDANCE_EMP.TIME_OUT]: "",
                      }))
                    }
                    disabled={
                      fieldsLocked ||
                      clockTimesDisabled ||
                      !String(form[ATTENDANCE_EMP.TIME_OUT] ?? "").trim()
                    }
                    className={employeeModalClearTimeButtonClass}
                    title={tl(
                      "timeOutClearHint",
                      "Xóa thời gian ra (để trống)",
                    )}
                  >
                    {tl("clearTimeOut", "Xóa giờ ra")}
                  </button>
                </div>
              </div>
            </div>
            <div
              className={`grid min-w-0 items-end gap-1.5 sm:col-span-2 sm:gap-3 ${
                showDriverOtMinutesField
                  ? "grid-cols-2 md:grid-cols-4"
                  : "grid-cols-1 sm:grid-cols-2"
              }`}
            >
              <div className={employeeModalOtRowColClass}>
                <label className={employeeModalLabelClass}>
                  {tl("lunchOvertimeHours", "Thời gian TC trưa")}
                </label>
                <select
                  name={ATTENDANCE_EMP.LUNCH_OT_HOURS}
                  value={
                    form[ATTENDANCE_EMP.LUNCH_OT_HOURS] === "" ||
                    form[ATTENDANCE_EMP.LUNCH_OT_HOURS] == null
                      ? ""
                      : String(form[ATTENDANCE_EMP.LUNCH_OT_HOURS])
                  }
                  onChange={handleChange}
                  disabled={lunchOtLocked}
                  className={employeeModalOtRowFieldClass}
                >
                  <option value="">
                    {tl("lunchOvertimePlaceholder", "— Không chọn —")}
                  </option>
                  {LUNCH_OT_HOUR_OPTIONS.map((h) => (
                    <option key={h} value={String(h)}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              {showDriverOtMinutesField ? (
                <>
                  <div className={employeeModalOtRowColClass}>
                    <label className={employeeModalLabelClass}>
                      {tl("driverOvertimeMinutes", "Thời gian TC - ca ngày")}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      name={ATTENDANCE_EMP.DRIVER_OT_MINUTES}
                      value={
                        form[ATTENDANCE_EMP.DRIVER_OT_MINUTES] === "" ||
                        form[ATTENDANCE_EMP.DRIVER_OT_MINUTES] == null
                          ? ""
                          : String(form[ATTENDANCE_EMP.DRIVER_OT_MINUTES])
                      }
                      onChange={handleChange}
                      disabled={fieldsLocked}
                      placeholder={tl(
                        "driverOvertimeMinutesPlaceholder",
                        "VD: 60",
                      )}
                      className={employeeModalOtRowFieldClass}
                    />
                  </div>
                  <div className={employeeModalOtRowColClass}>
                    <label className={employeeModalLabelClass}>
                      {tl(
                        "driverNightOvertimeMinutes",
                        "Thời gian TC - ca đêm",
                      )}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      name={ATTENDANCE_EMP.DRIVER_NIGHT_OT_MINUTES}
                      value={
                        form[ATTENDANCE_EMP.DRIVER_NIGHT_OT_MINUTES] === "" ||
                        form[ATTENDANCE_EMP.DRIVER_NIGHT_OT_MINUTES] == null
                          ? ""
                          : String(form[ATTENDANCE_EMP.DRIVER_NIGHT_OT_MINUTES])
                      }
                      onChange={handleChange}
                      disabled={fieldsLocked}
                      placeholder={tl(
                        "driverNightOvertimeMinutesPlaceholder",
                        "VD: 60",
                      )}
                      className={employeeModalOtRowFieldClass}
                    />
                  </div>
                </>
              ) : null}
              <div className={employeeModalOtRowColClass}>
                <label className={employeeModalLabelClass}>
                  {tl("leaveTypeColumn", "Loại phép")}
                </label>
                <select
                  value={String(form[ATTENDANCE_EMP.LEAVE_TYPE] ?? "").trim()}
                  onChange={handleLoaiPhepSelect}
                  disabled={isViewOnly}
                  className={employeeModalOtRowFieldClass}
                  style={{
                    color:
                      getAttendanceLeaveTypeColorCss(
                        form[ATTENDANCE_EMP.LEAVE_TYPE],
                      ) || undefined,
                  }}
                >
                  <option value="" className="text-slate-500">
                    {tl("leaveTypePlaceholder", "— Không chọn —")}
                  </option>
                  {(() => {
                    const raw = String(
                      form[ATTENDANCE_EMP.LEAVE_TYPE] ?? "",
                    ).trim();
                    const isStd = Boolean(findGioVaoTypeOptionMatch(raw));
                    return !isStd && raw ? (
                      <option
                        value={raw}
                        style={{
                          color:
                            getAttendanceLeaveTypeColorCss(raw) || "#dc2626",
                        }}
                      >
                        {raw}{" "}
                        {tl("leaveTypeCurrentValue", "(giá trị hiện tại)")}
                      </option>
                    ) : null;
                  })()}
                  {LOAI_PHEP_OPTION_ELEMENTS}
                </select>
              </div>
            </div>
            {hasClockInTime &&
            !isAttendanceLoaiPhepAllowsClockTimes(
              form[ATTENDANCE_EMP.LEAVE_TYPE],
            ) ? (
              <p className="sm:col-span-2 mt-0 text-[10px] leading-tight text-purple-700/90 dark:text-purple-300/90">
                {tl(
                  "loaiPhepClearsTimeInOnSelect",
                  "Đã có giờ vào — chọn loại phép (trừ VT, 1/2PN) sẽ xóa giờ vào/ra khi lưu.",
                )}
              </p>
            ) : null}
            <div className="sm:col-span-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3 sm:gap-3">
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("workShift", "Ca làm việc")}
                  <span className="ml-1 font-normal normal-case tracking-normal text-[10px] text-slate-500 dark:text-slate-400">
                    (S1 ngày, S2 đêm)
                  </span>
                </label>
                <select
                  name={ATTENDANCE_EMP.SHIFT}
                  value={form[ATTENDANCE_EMP.SHIFT] ?? ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      [ATTENDANCE_EMP.SHIFT]: e.target.value,
                    }))
                  }
                  disabled={isViewOnly}
                  className={employeeModalSelectFieldClass}
                >
                  <option value="">{tl("chooseShift", "Chọn ca")}</option>
                  {(() => {
                    const raw = String(form[ATTENDANCE_EMP.SHIFT] ?? "").trim();
                    const isStd = ATTENDANCE_CA_LAM_VIEC_OPTIONS.some(
                      (o) => o.value === raw,
                    );
                    return !isStd && raw ? (
                      <option value={raw}>
                        {raw} {tl("shiftCurrentValue", "(giá trị hiện tại)")}
                      </option>
                    ) : null;
                  })()}
                  {ATTENDANCE_CA_LAM_VIEC_OPTIONS.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label
                  htmlFor="departmentCheckConfirmed"
                  className={employeeModalLabelClass}
                >
                  {tl("departmentCheckTitle", "Kiểm tra bộ phận")}
                </label>
                <select
                  id="departmentCheckConfirmed"
                  name="boPhanChuaDung"
                  value={isBoPhanChuaDung(form.boPhanChuaDung) ? "NO" : "YES"}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      boPhanChuaDung: e.target.value === "NO" ? "YES" : "",
                    }))
                  }
                  disabled={isViewOnly}
                  className={employeeModalSelectFieldClass}
                >
                  <option value="YES">
                    {tl("departmentCheckYes", "ĐÚNG")}
                  </option>
                  <option value="NO">{tl("departmentCheckNo", "SAI")}</option>
                </select>
              </div>
              <div className="min-w-0">
                <label className={employeeModalLabelClass}>
                  {tl("compensatoryLeaveField", "Nghỉ bù")}
                </label>
                <select
                  name="duocNghiBu"
                  value={
                    !dayIsCompensatory
                      ? ""
                      : isDuocNghiBuExplicitlyNo(form.duocNghiBu)
                        ? "NO"
                        : "YES"
                  }
                  disabled={
                    !dayIsCompensatory ||
                    isViewOnly ||
                    !canEditCompensatoryLeave
                  }
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      duocNghiBu: e.target.value === "NO" ? "NO" : "YES",
                    }))
                  }
                  className={employeeModalSelectFieldClass}
                >
                  <option value="NO">
                    {tl("compensatoryLeaveNo", "Không")}
                  </option>
                  <option value="YES">
                    {tl("compensatoryLeaveYes", "Có")}
                  </option>
                </select>
              </div>
            </div>
            <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:col-span-2 sm:gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="hoVaTenNenVangCheck"
                  className={employeeModalLabelClass}
                >
                  {tl("hoVaTenYellowBg", "Check tăng ca")}
                </label>
                <label
                  className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border-2 px-2 py-1 transition ${
                    otCheckOn
                      ? "border-amber-300 bg-amber-50 dark:border-amber-600/60 dark:bg-amber-950/30"
                      : "border-blue-200 bg-white dark:border-blue-800 dark:bg-slate-950"
                  } ${isViewOnly || !canEditOtCheck || otCheckFieldDisabled ? "cursor-not-allowed opacity-60" : "hover:border-amber-300"}`}
                >
                  <input
                    id="hoVaTenNenVangCheck"
                    type="checkbox"
                    checked={otCheckOn}
                    disabled={
                      isViewOnly || !canEditOtCheck || otCheckFieldDisabled
                    }
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setForm((prev) => {
                        const leaveType = String(
                          prev[ATTENDANCE_EMP.LEAVE_TYPE] ?? "",
                        ).trim();
                        return {
                          ...prev,
                          [ATTENDANCE_EMP.NAME_YELLOW_BG]: checked ? "YES" : "",
                          ...(checked && !leaveType
                            ? { [ATTENDANCE_EMP.LEAVE_TYPE_CHECK]: "" }
                            : {}),
                        };
                      });
                    }}
                    className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 accent-amber-500"
                  />
                  <span className="text-xs font-bold leading-tight text-slate-800 dark:text-slate-100">
                    {otCheckOn
                      ? tl("compensatoryLeaveYes", "Có")
                      : tl("compensatoryLeaveNo", "Không")}
                  </span>
                </label>
              </div>
              <div className="min-w-0">
                <label
                  htmlFor="loaiPhepCheck"
                  className={employeeModalLabelClass}
                >
                  {tl("leaveTypeCheckLabel", "Check loại phép")}
                </label>
                <label
                  className={`flex min-h-9 items-center gap-2 rounded-lg border-2 px-2 py-1 transition ${
                    leaveTypeCheckPurplePreview
                      ? "border-violet-300 bg-violet-50 dark:border-violet-600/60 dark:bg-violet-950/30"
                      : leaveTypeCheckOn
                        ? "border-amber-300 bg-amber-50 dark:border-amber-600/60 dark:bg-amber-950/30"
                        : "border-blue-200 bg-white dark:border-blue-800 dark:bg-slate-950"
                  } ${
                    leaveTypeCheckDisabled
                      ? "cursor-not-allowed opacity-60"
                      : "cursor-pointer hover:border-violet-300"
                  }`}
                >
                  <input
                    id="loaiPhepCheck"
                    type="checkbox"
                    checked={leaveTypeCheckOn}
                    disabled={leaveTypeCheckDisabled}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        [ATTENDANCE_EMP.LEAVE_TYPE_CHECK]: e.target.checked
                          ? "YES"
                          : "",
                      }))
                    }
                    className={`h-3.5 w-3.5 shrink-0 rounded border-slate-300 ${
                      leaveTypeCheckPurplePreview
                        ? "accent-violet-600"
                        : "accent-amber-500"
                    }`}
                  />
                  <span className="text-xs font-bold leading-tight text-slate-800 dark:text-slate-100">
                    {leaveTypeCheckOn
                      ? tl("compensatoryLeaveYes", "Có")
                      : tl("compensatoryLeaveNo", "Không")}
                  </span>
                </label>
              </div>
            </div>
            {!isViewOnly ? (
              <Button
                type="submit"
                variant="primary"
                block
                loading={saving}
                className="mt-0.5 sm:col-span-2"
              >
                {saving
                  ? tl("savingEmployee", "Đang lưu…")
                  : isEditMode
                    ? t("attendanceList.btnUpdate")
                    : t("attendanceList.btnAdd")}
              </Button>
            ) : null}
          </form>
        </div>
      </div>
    </div>
  );
}
