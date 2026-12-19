import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useDeferredValue,
} from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useUserIdentity, useUserPermissions } from "@/contexts/UserContext";
import { canManageAnnualLeave } from "@/config/authRoles";
import { db, ref, remove, update } from "@/services/firebase";
import AlertMessage from "@/components/ui/AlertMessage";
import PayrollMonthGridLoadingOverlay from "@/features/payroll/timesheet/PayrollMonthGridLoadingOverlay";
import { buildAnnualLeaveManagerRowCatalog, resolveAnnualLeaveManagerTableEntries } from "./annualLeaveManagerFilter";
import AnnualLeaveManagerActionsMenu from "./AnnualLeaveManagerActionsMenu";
import AnnualLeaveManagerTableSection from "./AnnualLeaveManagerTableSection";
import AnnualLeaveManagerToolbar from "./AnnualLeaveManagerToolbar";
import { ANNUAL_LEAVE_MANAGER_MIN_YEAR } from "./annualLeaveFields";
import {
  ANNUAL_LEAVE_MANAGER_MONTH_VALUES,
  parseAnnualLeaveManagerMonthFilter,
  resolveAnnualLeaveManagerThroughDateKey,
} from "./annualLeaveManagerMonthFilter";
import { parseAnnualLeaveExcelFile } from "./annualLeaveExcelImport";
import { exportAnnualLeaveExcel } from "./annualLeaveExcelExport";
import { downloadXlsxBuffer } from "@/utils/downloadXlsxBuffer";
import { useAnnualLeaveYearData } from "./useAnnualLeaveYearData";
import { useAnnualLeaveDailySyncLock } from "./annualLeaveLiveExternalHooks";
import {
  persistAnnualLeaveMonthFromAttendance,
  persistAnnualLeaveYearFromAttendance,
} from "./annualLeaveAttendanceSync";
import {
  annualLeaveYearRefPath,
  buildAnnualLeaveMergeUploadUpdates,
} from "./annualLeaveYearDataOps";
import { syncAnnualLeaveForLocalDayRollover } from "./annualLeaveDailyAttendanceSync";
import AttendanceHrPageShell from "@/features/attendance/AttendanceHrPageShell";
import { useDebouncedSearchQuery } from "@/hooks/useDebouncedSearchQuery";
import { useTodayDateKeyLocal } from "@/hooks/useTodayDateKeyLocal";
import "@/features/attendance/list/attendanceToolbarFocus.css";
import "./annualLeaveManager.css";
import { confirmDialog } from "@/components/ui/confirmDialog";
import { LuDownload } from "react-icons/lu";
import {
  buttonClass,
  pageSubtitleClass,
  pageTitleClass,
} from "@/components/ui/uiClasses";

function currentYear() {
  return new Date().getFullYear();
}

function clampAnnualLeaveManagerYear(value) {
  const y = Number(value);
  const max = Math.max(currentYear(), ANNUAL_LEAVE_MANAGER_MIN_YEAR) + 2;
  if (!Number.isFinite(y))
    return Math.max(currentYear(), ANNUAL_LEAVE_MANAGER_MIN_YEAR);
  return Math.min(Math.max(y, ANNUAL_LEAVE_MANAGER_MIN_YEAR), max);
}

const YEAR_OPTIONS = Array.from(
  {
    length:
      Math.max(currentYear(), ANNUAL_LEAVE_MANAGER_MIN_YEAR) +
      2 -
      ANNUAL_LEAVE_MANAGER_MIN_YEAR +
      1,
  },
  (_, i) => ANNUAL_LEAVE_MANAGER_MIN_YEAR + i,
);

export default function AnnualLeaveManager() {
  const { t } = useTranslation();
  const { user } = useUserIdentity();
  const { userRole } = useUserPermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const yearFromUrl = Number(searchParams.get("year"));
  const monthFromUrl = parseAnnualLeaveManagerMonthFilter(
    searchParams.get("month"),
  );
  const [year, setYear] = useState(() =>
    clampAnnualLeaveManagerYear(yearFromUrl),
  );
  const [monthFilter, setMonthFilter] = useState(monthFromUrl);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [dailySyncing, setDailySyncing] = useState(false);
  const { query: debouncedSearch, onDebouncedSearchChange } =
    useDebouncedSearchQuery(year);
  const [deptFilter, setDeptFilter] = useState("");
  const deferredDeptFilter = useDeferredValue(deptFilter);
  const deptFilterPending = deptFilter !== deferredDeptFilter;
  const [alert, setAlert] = useState({ show: false, type: "", message: "" });
  const [actionsOpen, setActionsOpen] = useState(false);
  const fileInputRef = useRef(null);
  const exportRef = useRef(null);
  const actionsAnchorRef = useRef(null);
  const actionsPanelRef = useRef(null);
  const dailySyncTodayRef = useRef("");

  const canManage = canManageAnnualLeave(user, userRole);
  const todayKey = useTodayDateKeyLocal();
  const { yearData, yearLoading } = useAnnualLeaveYearData(year);
  const { active: dailySyncLockActive } = useAnnualLeaveDailySyncLock(year);
  /** Đồng bộ hằng ngày (máy này hoặc máy khác) — chạy nền, không che bảng. */
  const backgroundSyncing = !syncing && (dailySyncing || dailySyncLockActive);

  useEffect(() => {
    if (!canManage || !todayKey) return;
    if (dailySyncTodayRef.current === todayKey) return;

    let cancelled = false;
    dailySyncTodayRef.current = todayKey;
    void syncAnnualLeaveForLocalDayRollover(db, {
      todayKey,
      updatedBy: user?.email ?? "client-daily",
      onHeavyWorkStart: () => {
        if (!cancelled) setDailySyncing(true);
      },
    })
      .catch(() => {
        dailySyncTodayRef.current = "";
      })
      .finally(() => {
        if (!cancelled) setDailySyncing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [canManage, todayKey, user?.email]);

  useEffect(() => {
    const rawYear = searchParams.get("year");
    if (!rawYear) return;

    const nextYear = clampAnnualLeaveManagerYear(Number(rawYear));
    const nextMonth = parseAnnualLeaveManagerMonthFilter(
      searchParams.get("month"),
    );

    setYear(nextYear);
    setMonthFilter(nextMonth);

    const params = { year: String(nextYear) };
    if (nextMonth) params.month = nextMonth;

    const urlMonth = searchParams.get("month") ?? "";
    const needsReplace =
      String(nextYear) !== rawYear ||
      nextMonth !== parseAnnualLeaveManagerMonthFilter(urlMonth);

    if (needsReplace) {
      setSearchParams(params, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    setDeptFilter("");
  }, [year]);

  const rowCatalog = useMemo(
    () => buildAnnualLeaveManagerRowCatalog(yearData),
    [yearData],
  );
  const { entries, deptIndex, departments, storedMonthlyByEmpKey } = rowCatalog;

  const exportFiltersRef = useRef({ search: "", deptFilter: "" });
  exportFiltersRef.current = {
    search: debouncedSearch,
    deptFilter: deferredDeptFilter,
  };

  const tableFilterKey = `${deferredDeptFilter}\0${debouncedSearch}`;

  const { tableEntries: filteredEntries, lazyLoadRequired } = useMemo(() => {
    const resolved = resolveAnnualLeaveManagerTableEntries(
      entries,
      {
        search: debouncedSearch,
        deptFilter: deferredDeptFilter,
      },
      deptIndex,
    );
    return {
      tableEntries: resolved.entries,
      lazyLoadRequired: resolved.lazyLoadRequired,
    };
  }, [entries, debouncedSearch, deferredDeptFilter, deptIndex]);

  const totalEmployeeCount = entries.length;
  const displayRowCount = useMemo(() => {
    const resolved = resolveAnnualLeaveManagerTableEntries(
      entries,
      {
        search: debouncedSearch,
        deptFilter,
      },
      deptIndex,
    );
    if (resolved.lazyLoadRequired) return totalEmployeeCount;
    return resolved.entries.length;
  }, [entries, debouncedSearch, deptFilter, deptIndex, totalEmployeeCount]);
  const detailThroughDateKey = useMemo(
    () => resolveAnnualLeaveManagerThroughDateKey(year, monthFilter, todayKey),
    [year, monthFilter, todayKey],
  );

  const syncSearchParams = useCallback(
    (nextYear, nextMonthFilter) => {
      const params = { year: String(nextYear) };
      const month = parseAnnualLeaveManagerMonthFilter(nextMonthFilter);
      if (month) params.month = month;
      setSearchParams(params, { replace: true });
    },
    [setSearchParams],
  );

  const handleYearChange = useCallback(
    (event) => {
      const y = Number(event.target.value);
      setYear(y);
      setMonthFilter("");
      syncSearchParams(y, "");
    },
    [syncSearchParams],
  );

  const handleMonthFilterChange = useCallback(
    (event) => {
      const nextMonth = parseAnnualLeaveManagerMonthFilter(event.target.value);
      setMonthFilter(nextMonth);
      syncSearchParams(year, nextMonth);
    },
    [syncSearchParams, year],
  );

  const handleDeptFilterChange = useCallback((event) => {
    setDeptFilter(event.target.value);
  }, []);

  const handleRecalculate = useCallback(async () => {
    if (!canManage || syncing) return;
    setSyncing(true);
    try {
      const { appliedCount } = await persistAnnualLeaveYearFromAttendance(db, {
        year,
        attendanceRootPath: "attendance",
        updatedBy: user?.email ?? "",
        rebuildLeaveAgg: true,
      });
      setAlert({
        show: true,
        type: "success",
        message: t("annualLeave.recalculateSuccess", {
          defaultValue: "Đã cập nhật {{count}} bản ghi phép năm từ điểm danh.",
          count: appliedCount,
        }),
      });
    } catch (err) {
      setAlert({
        show: true,
        type: "error",
        message:
          err?.message ||
          t("annualLeave.recalculateError", {
            defaultValue: "Không thể tính lại phép năm.",
          }),
      });
    } finally {
      setSyncing(false);
    }
  }, [canManage, syncing, year, user?.email, t]);

  const handleAdjustmentSaved = useCallback(() => {
    setAlert({
      show: true,
      type: "success",
      message: t("annualLeave.adjustmentSaveSuccess", {
        defaultValue: "Đã lưu điều chỉnh phép năm.",
      }),
    });
  }, [t]);

  const handleAdjustmentSaveError = useCallback((err, fallbackMessage) => {
    setAlert({
      show: true,
      type: "error",
      message: err?.message || fallbackMessage,
    });
  }, []);

  const handleUpload = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      if (e.target) e.target.value = "";
      if (!file || !canManage) return;

      setUploading(true);
      try {
        const { records, errors } = await parseAnnualLeaveExcelFile(file, {
          year,
        });
        if (errors.length > 0 && records.length === 0) {
          setAlert({ show: true, type: "error", message: errors.join(" ") });
          return;
        }

        const { updates, importedCount, newEmpKeys } =
          buildAnnualLeaveMergeUploadUpdates({
          year,
          records,
          existingYearData: yearData,
          updatedBy: user?.email ?? "",
        });

        await update(ref(db), updates);

        if (newEmpKeys.length > 0) {
          await persistAnnualLeaveMonthFromAttendance(db, {
            year,
            dateKey: todayKey,
            attendanceRootPath: "attendance",
            updatedBy: user?.email ?? "",
            scopeEmpKeySet: new Set(newEmpKeys),
          });
        }
        setAlert({
          show: true,
          type: "success",
          message: t("annualLeave.uploadSuccess", {
            count: importedCount,
            year,
          }),
        });
        if (errors.length > 0) {
          setAlert({
            show: true,
            type: "warning",
            message: errors.join(" "),
          });
        }
      } catch (err) {
        setAlert({
          show: true,
          type: "error",
          message: err?.message || t("annualLeave.uploadError"),
        });
      } finally {
        setUploading(false);
      }
    },
    [canManage, year, user?.email, yearData, t, todayKey],
  );

  const handleDeleteYearData = useCallback(async () => {
    if (!canManage || deleting) return;
    const employeeCount = entries.length;
    const confirmed = await confirmDialog({
      message: t("annualLeave.deleteYearDataConfirm", {
        year,
        count: employeeCount,
      }),
      tone: "danger",
    });
    if (!confirmed) return;

    setDeleting(true);
    try {
      await remove(ref(db, annualLeaveYearRefPath(year)));
      setAlert({
        show: true,
        type: "success",
        message: t("annualLeave.deleteYearDataSuccess", { year }),
      });
    } catch (err) {
      setAlert({
        show: true,
        type: "error",
        message:
          err?.message ||
          t("annualLeave.deleteYearDataError", {
            defaultValue: "Không xóa được dữ liệu phép năm.",
          }),
      });
    } finally {
      setDeleting(false);
    }
  }, [canManage, deleting, entries.length, t, year]);

  const handleExport = useCallback(async () => {
    try {
      const { search: exportSearch, deptFilter: exportDeptFilter } =
        exportFiltersRef.current;
      const exportRows =
        exportRef.current?.getExportRows({
          search: exportSearch,
          deptFilter: exportDeptFilter,
        }) ?? [];
      if (!exportRows.length) return;
      const monthColumnLabels =
        exportRef.current?.getMonthColumnLabels?.() ?? [];
      const monthlyByEmpKey =
        exportRef.current?.getMonthlyByEmpKey?.({
          search: exportSearch,
          deptFilter: exportDeptFilter,
        }) ?? {};
      const buffer = await exportAnnualLeaveExcel(exportRows, year, {
        monthColumnLabels,
        monthlyByEmpKey,
      });
      downloadXlsxBuffer(buffer, `PAVONINE_annual_leave_${year}.xlsx`);
    } catch (err) {
      setAlert({
        show: true,
        type: "error",
        message: err?.message || t("annualLeave.exportError"),
      });
    }
  }, [year, t]);

  const actionsMenu = useMemo(
    () => (
      <AnnualLeaveManagerActionsMenu
        t={t}
        canManage={canManage}
        actionsOpen={actionsOpen}
        setActionsOpen={setActionsOpen}
        actionsAnchorRef={actionsAnchorRef}
        actionsPanelRef={actionsPanelRef}
        fileInputRef={fileInputRef}
        syncing={syncing || backgroundSyncing}
        uploading={uploading}
        deleting={deleting}
        hasEntries={entries.length > 0}
        onRecalculate={handleRecalculate}
        onUpload={handleUpload}
        onDelete={() => void handleDeleteYearData()}
      />
    ),
    [
      t,
      canManage,
      actionsOpen,
      syncing,
      backgroundSyncing,
      uploading,
      deleting,
      entries.length,
      handleRecalculate,
      handleUpload,
      handleDeleteYearData,
    ],
  );

  if (!user) {
    return (
      <AttendanceHrPageShell>
        <div className="annual-leave-viewport w-full max-w-none">
          <div className="annual-leave-wrap">
            <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
              {t("annualLeave.pleaseLogin")}
            </p>
          </div>
        </div>
      </AttendanceHrPageShell>
    );
  }

  return (
    <AttendanceHrPageShell>
      <div className="annual-leave-viewport w-full max-w-none">
        <AlertMessage
          alert={alert}
          autoHideMs={4000}
          onClose={() => setAlert((a) => ({ ...a, show: false }))}
        />

        <div className="annual-leave-wrap">
          <header className="annual-leave-topbar">
            <div className="annual-leave-topbar-text">
              <h1 className={pageTitleClass}>{t("annualLeave.title")}</h1>
              <p className={pageSubtitleClass}>{t("annualLeave.subtitle")}</p>
            </div>
            <div className="annual-leave-topbar-actions">
              <button
                type="button"
                className={buttonClass()}
                onClick={() => void handleExport()}
                disabled={entries.length === 0}
              >
                <LuDownload aria-hidden />
                {t("annualLeave.exportExcel")}
              </button>
              {actionsMenu}
            </div>
          </header>

          <AnnualLeaveManagerToolbar
            t={t}
            year={year}
            yearOptions={YEAR_OPTIONS}
            monthFilter={monthFilter}
            monthOptions={ANNUAL_LEAVE_MANAGER_MONTH_VALUES}
            searchResetKey={year}
            onDebouncedSearchChange={onDebouncedSearchChange}
            deptFilter={deptFilter}
            departments={departments}
            displayRowCount={displayRowCount}
            deptFilterPending={deptFilterPending}
            onYearChange={handleYearChange}
            onMonthFilterChange={handleMonthFilterChange}
            onDeptFilterChange={handleDeptFilterChange}
          />

          {backgroundSyncing ? (
            <div
              className="annual-leave-bg-sync"
              role="status"
              aria-live="polite"
            >
              <span className="annual-leave-bg-sync__spinner" aria-hidden="true" />
              {t("annualLeave.backgroundSyncing", {
                defaultValue:
                  "Đang cập nhật phép năm từ điểm danh ở chế độ nền — bạn vẫn xem và tra cứu bình thường.",
              })}
            </div>
          ) : null}

          <div className="annual-leave-table-shell">
            <PayrollMonthGridLoadingOverlay
              active={yearLoading || syncing}
              mode="overlay"
              message={
                syncing
                  ? t("annualLeave.recalculating", {
                      defaultValue: "Đang tính lại…",
                    })
                  : undefined
              }
              subtitle={
                syncing
                  ? t("annualLeave.recalculatingSubtitle", {
                      defaultValue:
                        "Đang đồng bộ phép năm từ điểm danh, vui lòng chờ…",
                    })
                  : undefined
              }
              className="rounded-[14px]"
            />

            {yearLoading ? (
              <div className="annual-leave-table-compact min-h-[20rem]" aria-hidden="true" />
            ) : (
              <AnnualLeaveManagerTableSection
                year={year}
                monthFilter={monthFilter}
                entries={entries}
                deptIndex={deptIndex}
                filteredEntries={filteredEntries}
                tableFilterKey={tableFilterKey}
                filterPending={deptFilterPending}
                lazyLoadRequired={lazyLoadRequired}
                totalEmployeeCount={totalEmployeeCount}
                storedMonthlyByEmpKey={storedMonthlyByEmpKey}
                detailThroughDateKey={detailThroughDateKey}
                exportRef={exportRef}
                canManage={canManage}
                onAdjustmentSaved={handleAdjustmentSaved}
                onAdjustmentSaveError={handleAdjustmentSaveError}
              />
            )}
          </div>
        </div>
      </div>
    </AttendanceHrPageShell>
  );
}
