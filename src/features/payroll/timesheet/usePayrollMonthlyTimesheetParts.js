/**
 * Các phần logic riêng của bảng chấm công tháng (tách từ PayrollMonthlyTimesheetModal):
 * báo cập nhật từ người khác, đo đỉnh hàng tiêu đề, cột phép năm, xuất Excel.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFirebaseValue } from "@/hooks/useFirebaseValue";
import { invalidatePayrollMonthCache } from "@/features/payroll/timesheet/payrollMonthCache";
import { filterPayrollMonthTimesheetRowIds } from "@/features/payroll/timesheet/payrollMonthTimesheetFilters";
import { writePayrollMonthlyTimesheetWorkbook } from "@/features/payroll/timesheet/payrollMonthlyTimesheetExcelGrid";
import { computePayrollMonthSummariesForIds } from "@/features/payroll/timesheet/payrollMonthSummaryCompute";
import {
  buildPayrollMonthlyTimesheetAnnualLeaveColsByRowId,
  resolvePayrollMonthlyTimesheetMonthIndex,
  resolvePayrollMonthlyTimesheetYear,
} from "@/features/payroll/timesheet/payrollMonthlyTimesheetAnnualLeaveCols";
import {
  useAnnualLeaveYearExternal,
  useLeaveAggYearExternal,
} from "@/features/leave/annualLeaveLiveExternalHooks";
import { indexAnnualLeaveYearByEmpKey } from "@/features/leave/annualLeaveEmpKey";
import { payrollExportDepartmentFilenameSuffix } from "@/features/payroll/payrollExportDepartmentFilter";
import { downloadXlsxBuffer } from "@/utils/downloadXlsxBuffer";
import { MONTH_HEADER_ROW_TOPS_DEFAULT } from "./PayrollMonthlyTimesheetRows";

/**
 * Theo dõi `attendanceMeta/lastModified/{tháng}`: có người khác sửa sau lần tải gần nhất
 * thì bật cờ và xoá cache tháng; tải xong thì tắt cờ.
 */
export function usePayrollMonthRemoteUpdate({
  open,
  monthFirstKey,
  cacheKey,
  loading,
  loadingMore,
  displayDayChunks,
}) {
  const [hasRemoteUpdate, setHasRemoteUpdate] = useState(false);
  const localLastLoadedAtRef = useRef(0);
  const attendanceMetaPath = useMemo(() => {
    if (!open) return null;
    return `attendanceMeta/lastModified/${monthFirstKey.slice(0, 7)}`;
  }, [open, monthFirstKey]);
  const { data: remoteModifiedRaw } = useFirebaseValue(attendanceMetaPath, {
    enabled: open,
  });

  useEffect(() => {
    const remoteTs = Number(remoteModifiedRaw ?? 0);
    if (remoteTs > localLastLoadedAtRef.current) {
      setHasRemoteUpdate(true);
    }
  }, [remoteModifiedRaw]);

  useEffect(() => {
    if (!hasRemoteUpdate || !open) return;
    invalidatePayrollMonthCache(cacheKey);
  }, [hasRemoteUpdate, open, cacheKey]);

  useEffect(() => {
    if (!loading && !loadingMore && displayDayChunks.length) {
      localLastLoadedAtRef.current = Date.now();
      setHasRemoteUpdate(false);
    }
  }, [loading, loadingMore, displayDayChunks]);

  return { hasRemoteUpdate, setHasRemoteUpdate };
}

/** Đỉnh (top) của 3 hàng tiêu đề dính — đo lại khi đổi kích thước / dữ liệu / zoom. */
export function usePayrollMonthHeaderRowTops(tableWrapRef, open, deps) {
  const [headerRowTops, setHeaderRowTops] = useState(
    MONTH_HEADER_ROW_TOPS_DEFAULT,
  );
  useEffect(() => {
    if (!open) return;
    const computeHeaderTops = () => {
      const root = tableWrapRef.current;
      if (!root) return;
      const rows = root.querySelectorAll("thead tr");
      if (!rows || rows.length < 3) return;
      const h1 = rows[0].getBoundingClientRect().height || 0;
      const h2 = rows[1].getBoundingClientRect().height || 0;
      const nextTops = {
        row1: 0,
        row2: Math.round(h1),
        row3: Math.round(h1 + h2),
      };
      setHeaderRowTops((prev) =>
        prev.row2 === nextTops.row2 && prev.row3 === nextTops.row3
          ? prev
          : nextTops,
      );
    };
    computeHeaderTops();
    const rafId = window.requestAnimationFrame(computeHeaderTops);
    window.addEventListener("resize", computeHeaderTops);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", computeHeaderTops);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps do nơi gọi truyền vào
  }, [open, tableWrapRef, ...deps]);
  return headerRowTops;
}

/** Dữ liệu phép năm năm đang xem + cột phép năm theo dòng (giữ map cũ để ít render lại). */
export function usePayrollMonthlyAnnualLeaveCols({
  open,
  includeAnnualLeaveCols,
  monthFirstKey,
  filteredIds,
  repById,
  monthlySummaryById,
}) {
  const timesheetYear = resolvePayrollMonthlyTimesheetYear(monthFirstKey);
  const timesheetMonthIndex =
    resolvePayrollMonthlyTimesheetMonthIndex(monthFirstKey);
  const { data: annualLeaveYearData } = useAnnualLeaveYearExternal(
    timesheetYear,
    open && includeAnnualLeaveCols,
  );
  const { data: leaveAggYearData } = useLeaveAggYearExternal(
    timesheetYear,
    open && includeAnnualLeaveCols,
  );

  const annualLeaveByEmpKey = useMemo(() => {
    if (!includeAnnualLeaveCols) return null;
    return indexAnnualLeaveYearByEmpKey(annualLeaveYearData);
  }, [includeAnnualLeaveCols, annualLeaveYearData]);

  const annualLeaveColsPrevRef = useRef(null);
  const annualLeaveColsByRowId = useMemo(() => {
    if (!includeAnnualLeaveCols) {
      annualLeaveColsPrevRef.current = null;
      return null;
    }
    const map = buildPayrollMonthlyTimesheetAnnualLeaveColsByRowId({
      year: timesheetYear,
      monthIndex: timesheetMonthIndex,
      ids: filteredIds,
      repById,
      summaryById: monthlySummaryById,
      annualLeaveByEmpKey,
      leaveAggYearData,
      previousByRowId: annualLeaveColsPrevRef.current,
    });
    annualLeaveColsPrevRef.current = map;
    return map;
  }, [
    includeAnnualLeaveCols,
    timesheetYear,
    timesheetMonthIndex,
    filteredIds,
    repById,
    monthlySummaryById,
    annualLeaveByEmpKey,
    leaveAggYearData,
  ]);

  return {
    timesheetYear,
    timesheetMonthIndex,
    annualLeaveByEmpKey,
    leaveAggYearData,
    annualLeaveColsByRowId,
  };
}

function exportTimestamp(d = new Date()) {
  const p2 = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}_${p2(
    d.getHours(),
  )}${p2(d.getMinutes())}`;
}

/** Xuất Excel bảng chấm công tháng theo bộ phận chọn trong popup xuất. */
export function usePayrollMonthlyTimesheetExport({
  tlPage,
  setError,
  sortedIds,
  repById,
  summaryRepById,
  effectiveSearchTerm,
  normalizeDepartment,
  needsPresenceFlags,
  presenceFlagsById,
  presenceFilterState,
  monthKeys,
  chunkByDate,
  monthlySummaryById,
  summaryCacheRef,
  detailHeadersByGroup,
  includeAnnualLeaveCols,
  timesheetYear,
  timesheetMonthIndex,
  annualLeaveByEmpKey,
  leaveAggYearData,
}) {
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);

  const handleExportExcel = useCallback(
    async (exportDepartments) => {
      const exportIds = filterPayrollMonthTimesheetRowIds({
        sortedIds,
        repById,
        searchTerm: effectiveSearchTerm,
        departmentFilters: exportDepartments,
        normalizeDepartment,
        needsPresenceFlags,
        presenceFlagsById,
        presenceFilters: presenceFilterState,
      });
      if (!exportIds.length) {
        setError(
          tlPage(
            "exportDepartmentFilteredEmpty",
            "Không có nhân viên thuộc bộ phận đã chọn trong khoảng đã chọn.",
          ),
        );
        return;
      }
      try {
        const missingSummaryIds = exportIds.filter(
          (id) => !monthlySummaryById.has(id),
        );
        let exportSummaryById = monthlySummaryById;
        if (missingSummaryIds.length > 0) {
          const extraSummaries = await computePayrollMonthSummariesForIds({
            monthKeys,
            chunkByDate,
            ids: missingSummaryIds,
            repById: summaryRepById,
            cache: summaryCacheRef.current,
          });
          if (extraSummaries?.size) {
            exportSummaryById = new Map(monthlySummaryById);
            for (const [id, summary] of extraSummaries) {
              exportSummaryById.set(id, summary);
            }
          }
        }

        const exportAnnualLeaveColsByRowId = includeAnnualLeaveCols
          ? buildPayrollMonthlyTimesheetAnnualLeaveColsByRowId({
              year: timesheetYear,
              monthIndex: timesheetMonthIndex,
              ids: exportIds,
              repById,
              summaryById: exportSummaryById,
              annualLeaveByEmpKey,
              leaveAggYearData,
            })
          : null;
        const buf = await writePayrollMonthlyTimesheetWorkbook({
          tlPage,
          monthKeys,
          chunkByDate,
          filteredIds: exportIds,
          repById,
          summaryById: exportSummaryById,
          detailHeaders: detailHeadersByGroup,
          includeAnnualLeaveCols,
          annualLeaveColsByRowId: exportAnnualLeaveColsByRowId,
        });
        const deptSuffix =
          payrollExportDepartmentFilenameSuffix(exportDepartments);
        downloadXlsxBuffer(
          buf,
          `BangChamCongThang_${exportTimestamp()}${deptSuffix}.xlsx`,
        );
        setExportModalOpen(false);
      } catch (e) {
        setError(
          tlPage(
            "monthlyTimesheetExportError",
            "Không xuất được Excel: {{error}}",
            { error: e?.message || String(e) },
          ),
        );
      }
    },
    [
      sortedIds,
      repById,
      effectiveSearchTerm,
      normalizeDepartment,
      needsPresenceFlags,
      presenceFlagsById,
      presenceFilterState,
      chunkByDate,
      detailHeadersByGroup,
      monthlySummaryById,
      monthKeys,
      summaryRepById,
      summaryCacheRef,
      tlPage,
      includeAnnualLeaveCols,
      timesheetYear,
      timesheetMonthIndex,
      annualLeaveByEmpKey,
      leaveAggYearData,
      setError,
    ],
  );

  const handleExportFromModal = useCallback(
    async (_from, _to, exportDepartments) => {
      setExportBusy(true);
      try {
        await handleExportExcel(exportDepartments);
      } finally {
        setExportBusy(false);
      }
    },
    [handleExportExcel],
  );

  return {
    exportModalOpen,
    setExportModalOpen,
    exportBusy,
    handleExportFromModal,
  };
}
