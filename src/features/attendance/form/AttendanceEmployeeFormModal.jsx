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
  isAttendanceGioVaoClockTime,
  isAttendanceLoaiPhepAllowsClockTimes,
} from "@/domain/hr/gioVaoTypeOptions";
import {
  normalizeBoPhanChuaDungForForm,
  isHoVaTenYellowHighlight,
  isLeaveTypeCheckHighlight,
  employeeHasPayrollOvertimeHours,
  isLeaveTypeCheckFieldDisabled,
  isLeaveTypeCheckPurpleHighlight,
  isOtCheckFieldDisabled,
  isAttendanceHalfPnLeaveType,
} from "@/domain/hr/dayMeta";
import { isSeasonalAttendanceRoot } from "@/domain/hr/seasonalStt";
import { shouldClientSyncAnnualLeaveForAttendanceRoot } from "@/features/leave/annualLeaveClientSync";
import { annualLeaveYearFromDateKey } from "@/features/leave/annualLeaveBalanceLookup";
import { canonicalAttendanceLoaiPhep } from "./attendanceGioVaoModalHelpers";
import {
  EMPLOYEE_REGIME,
  employeeRegimeFlagsFromSelectValue,
  getEmployeeRegimeSelectValue,
} from "@/domain/hr/employeeRegime";
import { ATTENDANCE_EMP } from "@/domain/hr/employeeFields";
import {
  attendanceExistingRawFromListRow,
  buildAttendanceFormState,
} from "./attendanceEmployeeFormState";
import Button from "@/components/ui/Button";
import { LuEye, LuUserPen, LuUserPlus } from "react-icons/lu";
import ModalHeader from "@/components/ui/ModalHeader";
import { cx, modalBackdropClass, modalPanel } from "@/components/ui/uiClasses";

import AttendanceFormShiftFlagsFields from "./AttendanceFormShiftFlagsFields";
import AttendanceFormOtLeaveFields from "./AttendanceFormOtLeaveFields";
import AttendanceFormClockFields from "./AttendanceFormClockFields";
import AttendanceFormIdentityFields from "./AttendanceFormIdentityFields";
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
          emphasis="solid"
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
              className="mb-1.5 rounded-lg border border-brand-200/80 bg-brand-50/90 px-2 py-1 text-center text-xs font-bold text-slate-900 dark:border-brand-800/60 dark:bg-brand-800/40 dark:text-slate-100"
              aria-label={tl("attendanceDateLabel", "Ngày điểm danh")}
            >
              <span className="text-[11px] font-semibold text-brand-700 dark:text-brand-200">
                {tl("attendanceDateLabel", "Ngày điểm danh")}
              </span>
              <span className="mx-1 text-brand-500">·</span>
              <span className="tabular-nums">{formattedAttendanceDate}</span>
            </p>
          ) : null}
          {isViewOnly ? (
            <p className="mb-1.5 rounded-lg border border-brand-200 bg-brand-50 px-2 py-0.5 text-center text-[11px] font-semibold leading-snug text-brand-800 dark:border-brand-800 dark:bg-brand-800/60 dark:text-brand-100">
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
            <AttendanceFormIdentityFields
              employeeRegimeSelectValue={employeeRegimeSelectValue}
              fieldsLocked={fieldsLocked}
              form={form}
              handleChange={handleChange}
              handleEmployeeRegimeChange={handleEmployeeRegimeChange}
              isSeasonalAttendance={isSeasonalAttendance}
              isViewOnly={isViewOnly}
              t={t}
              tl={tl}
            />
            <AttendanceFormClockFields
              clockTimesDisabled={clockTimesDisabled}
              fieldsLocked={fieldsLocked}
              form={form}
              handleGioVaoTimeInput={handleGioVaoTimeInput}
              setForm={setForm}
              tl={tl}
            />
            <AttendanceFormOtLeaveFields
              fieldsLocked={fieldsLocked}
              form={form}
              handleChange={handleChange}
              handleLoaiPhepSelect={handleLoaiPhepSelect}
              hasClockInTime={hasClockInTime}
              isViewOnly={isViewOnly}
              lunchOtLocked={lunchOtLocked}
              showDriverOtMinutesField={showDriverOtMinutesField}
              tl={tl}
            />
            <AttendanceFormShiftFlagsFields
              canEditCompensatoryLeave={canEditCompensatoryLeave}
              canEditOtCheck={canEditOtCheck}
              dayIsCompensatory={dayIsCompensatory}
              form={form}
              isViewOnly={isViewOnly}
              leaveTypeCheckDisabled={leaveTypeCheckDisabled}
              leaveTypeCheckOn={leaveTypeCheckOn}
              leaveTypeCheckPurplePreview={leaveTypeCheckPurplePreview}
              otCheckFieldDisabled={otCheckFieldDisabled}
              otCheckOn={otCheckOn}
              setForm={setForm}
              tl={tl}
            />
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
