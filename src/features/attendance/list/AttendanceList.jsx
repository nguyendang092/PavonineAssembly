import {
  memo,
  useState,
  useMemo,
  useCallback,
  useEffect,
  startTransition,
  lazy,
  Suspense,
} from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useSearchParams } from "react-router-dom";
import { useUser } from "@/contexts/UserContext";
import AlertMessage from "@/components/ui/AlertMessage";
import { useAttendanceDayFirebase } from "./useAttendanceDayFirebase";
import { useAttendanceListFilters } from "./useAttendanceListFilters";
import {
  useAttendanceFilterDropdownPlacement,
  useAttendanceActionDropdownPlacement,
  useAttendancePrintDropdownPlacement,
  useAttendanceOffHolidayDropdownPlacement,
} from "../useAttendanceToolbarDropdownPlacement";
import { useAttendanceListMutations } from "./useAttendanceListMutations";
import AttendanceListHeader from "./AttendanceListHeader";
import AttendanceListToolbarSection from "./AttendanceListToolbarSection";
import AttendanceListToolbarSearchCluster from "./AttendanceToolbarSearchCluster";
import AttendanceListContentSection from "./AttendanceListContentSection";
import AttendanceEmployeeFormHost from "../form/AttendanceEmployeeFormHost";
import AttendanceHrPageShell from "../AttendanceHrPageShell";
import { hrToolbarClass } from "../HrPageHeader";
import { cx } from "@/components/ui/uiClasses";
import { useAttendanceStatisticsSidebar } from "../stats/attendanceStatisticsSidebarContext";
import "./attendanceToolbarFocus.css";
import "../hrPageCompact.css";
import "./attendanceListPage.css";
import {
  useAttendanceListUiState,
  useAttendanceUnattendedPopupEffects,
} from "./useAttendanceListUiState";
import { useAttendanceComboChart } from "../stats/useAttendanceComboChart";
import { useAttendanceListToolbarEffects } from "./useAttendanceListToolbarEffects";
import { useAttendanceChartOrderHydration } from "../stats/useAttendanceChartOrderHydration";
import { useAttendanceMonthOffDays } from "../useAttendanceMonthOffDays";
import { useAttendanceListDerivedLists } from "./useAttendanceListDerivedLists";
import { useAttendanceListHandlers } from "./useAttendanceListHandlers";
import { useAttendanceListSetup } from "./useAttendanceListSetup";
import { useAttendanceListI18n } from "./useAttendanceListI18n";
import { useDebouncedSearchQuery } from "@/hooks/useDebouncedSearchQuery";
import { useSelectedDateWithTodayRollover } from "@/hooks/useSelectedDateWithTodayRollover";
import { useAttendanceCompareEmployees } from "../compare/useAttendanceCompareEmployees";
import { ISO_DATE_KEY_RE } from "@/utils/dateKey";
import {
  AttendanceListToolbarBranchContext,
  AttendanceListContentBranchContext,
  AttendanceListSearchBranchContext,
  AttendanceListFilteredDataBranchContext,
  AttendanceListComboBranchContext,
  AttendanceListEmployeeModalBranchContext,
} from "./attendanceListBranchContexts";
const AttendanceExportRangeModal = lazy(
  () => import("../export/AttendanceExportRangeModal"),
);
const AttendanceUnattendedModal = lazy(
  () => import("./AttendanceUnattendedModal"),
);
const AttendanceCompareEmployeesModal = lazy(
  () => import("../compare/AttendanceCompareEmployeesModal"),
);

const AttendanceList = memo(function AttendanceList({
  attendanceRootPath = "attendance",
  headerTitle,
  headerSubtitle,
  counterpartLinkTo = "/seasonal-staff-attendance",
  counterpartLinkLabelKey = "seasonalActiveEmployeesTitleShort",
  counterpartLinkLabelDefault = "Điểm danh nhân viên thời vụ",
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlDateKey = searchParams.get("date");
  const pinnedUrlDateKey =
    urlDateKey && ISO_DATE_KEY_RE.test(urlDateKey) ? urlDateKey : null;
  const { selectedDate, setSelectedDate } =
    useSelectedDateWithTodayRollover(pinnedUrlDateKey);

  useEffect(() => {
    if (!selectedDate || !ISO_DATE_KEY_RE.test(selectedDate)) return;
    const currentDate = searchParams.get("date");
    const hasAnnualLeaveParams =
      searchParams.has("year") || searchParams.has("month");
    if (currentDate === selectedDate && !hasAnnualLeaveParams) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("date", selectedDate);
        next.delete("year");
        next.delete("month");
        return next;
      },
      { replace: true },
    );
  }, [selectedDate, searchParams, setSearchParams]);
  const [alert, setAlert] = useState({ show: false, type: "", message: "" });
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [employeeModalRecord, setEmployeeModalRecord] = useState(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [searchResetNonce, setSearchResetNonce] = useState(0);
  const clearSearch = useCallback(() => {
    setSearchResetNonce((nonce) => nonce + 1);
  }, []);
  const searchResetKey = `${selectedDate}:${searchResetNonce}`;
  const { query: debouncedSearchTerm, onDebouncedSearchChange } =
    useDebouncedSearchQuery(searchResetKey);
  const [offDaysModalOpen, setOffDaysModalOpen] = useState(false);
  const { t, i18n } = useTranslation();
  const { user, userDepartments, userRole } = useUser();
  const ui = useAttendanceListUiState(user);
  const {
    filterDepartmentSearch,
    setFilterDepartmentSearch,
    departmentListFilter,
    setDepartmentListFilter,
    loaiPhepFilter,
    setLoaiPhepFilter,
    joinDateYearFilter,
    setJoinDateYearFilter,
    joinDateMonthFilter,
    setJoinDateMonthFilter,
    showOnlyUnattendedFilter,
    setShowOnlyUnattendedFilter,
    expandedSections,
    setExpandedSections,
    showComboChartModal,
    setShowComboChartModal,
    comboDashboardGroup,
    setComboDashboardGroup,
    comboChartBodyReady,
    setComboChartBodyReady,
    comboStatDetailKey,
    setComboStatDetailKey,
    comboChartDeptOrder,
    setComboChartDeptOrder,
    comboProductionDeptOrder,
    setComboProductionDeptOrder,
    printDropdownOpen,
    setPrintDropdownOpen,
    actionDropdownOpen,
    setActionDropdownOpen,
    isUploadingExcel,
    setIsUploadingExcel,
    showExportRangeModal,
    setShowExportRangeModal,
    exportRangeFrom,
    setExportRangeFrom,
    exportRangeTo,
    setExportRangeTo,
    exportRangeBusy,
    setExportRangeBusy,
    showUnattendedPopup,
    setShowUnattendedPopup,
    unattendedPopupDismissed,
    setUnattendedPopupDismissed,
    unattendedSessionSuppressed,
    setUnattendedSessionSuppressed,
    unattendedSuppressSessionCheckbox,
    setUnattendedSuppressSessionCheckbox,
    filterMenuDropdownOpen,
    setFilterMenuDropdownOpen,
    offHolidayDropdownOpen,
    setOffHolidayDropdownOpen,
    navbarMobileMenuOpen,
    setNavbarMobileMenuOpen,
    filterMenuRef,
    filterDropdownAnchorRef,
    filterMenuPanelRef,
    actionDropdownRef,
    printDropdownRef,
    actionDropdownAnchorRef,
    printDropdownAnchorRef,
    actionDropdownPanelRef,
    printDropdownPanelRef,
    offHolidayDropdownRef,
    offHolidayDropdownAnchorRef,
    offHolidayDropdownPanelRef,
    exportRangeModalInitializedRef,
    prevShowUnattendedPopupRef,
    isQuickNoCheckInActive,
    handleQuickNoCheckInFilter,
    closeUnattendedPopup,
  } = ui;

  const userEmailKey = useMemo(
    () => user?.email?.trim().toLowerCase() || "anonymous",
    [user?.email],
  );
  const location = useLocation();
  const { tl, tlComboStat, displayLocale } = useAttendanceListI18n(t, i18n);
  useEffect(() => {
    if (!Array.isArray(departmentListFilter)) {
      const v = String(departmentListFilter ?? "").trim();
      setDepartmentListFilter(v ? [v] : []);
    }
  }, [departmentListFilter, setDepartmentListFilter]);

  useAttendanceChartOrderHydration(
    userEmailKey,
    setComboChartDeptOrder,
    setComboProductionDeptOrder,
  );

  const {
    monthOffAndHoliday,
    monthOffDaysLoading,
    refreshMonthOffDays,
    dayOffToolbarButtonTitle,
  } = useAttendanceMonthOffDays({
    user,
    userRole,
    selectedDate,
    attendanceRootPath,
    tl,
    enabled: offHolidayDropdownOpen || offDaysModalOpen,
  });

  const { employees, employeesRef, isOffDay, isHolidayDay, isCompensatoryDay } =
    useAttendanceDayFirebase(attendanceRootPath, selectedDate);

  const {
    normalizeDepartment,
    loaiPhepFilterSet,
    filterAttendanceListRows,
    filteredEmployees,
    deferredFilteredEmployees,
    allLeaveTypesSelectAllChecked,
    allLeaveTypeFilterValues,
  } = useAttendanceListFilters({
    employees,
    searchTerm: debouncedSearchTerm,
    departmentListFilter,
    loaiPhepFilter,
    joinDateYearFilter,
    joinDateMonthFilter,
    showOnlyUnattendedFilter,
    attendanceRootPath,
  });

  const unattendedEmployees = useAttendanceUnattendedPopupEffects({
    user,
    selectedDate,
    employees,
    showUnattendedPopup,
    setShowUnattendedPopup,
    unattendedPopupDismissed,
    unattendedSessionSuppressed,
    setUnattendedSessionSuppressed,
    setUnattendedPopupDismissed,
    setUnattendedSuppressSessionCheckbox,
    prevShowUnattendedPopupRef,
  });

  const handleOpenUnattendedPopup = useCallback(() => {
    if (unattendedEmployees.length === 0) {
      setAlert({
        show: true,
        type: "info",
        message: tl(
          "unattendedEmpty",
          "Không có nhân viên nào chưa điểm danh trong ngày này.",
        ),
      });
      return;
    }
    setShowUnattendedPopup(true);
  }, [unattendedEmployees.length, setAlert, setShowUnattendedPopup, tl]);

  const { departments, buCongEmployees } = useAttendanceListDerivedLists({
    employees,
    deferredFilteredEmployees,
    loaiPhepFilterSet,
    showOnlyUnattendedFilter,
    normalizeDepartment,
  });

  const joinDateYearOptions = useMemo(() => {
    const s = new Set();
    for (const emp of employees) {
      const raw = String(emp.ngayVaoLam || "").trim();
      if (raw.length < 4) continue;
      const y = raw.slice(0, 4);
      if (/^\d{4}$/.test(y)) s.add(y);
    }
    return Array.from(s).sort((a, b) => Number(b) - Number(a));
  }, [employees]);

  const joinDateMonthOptions = useMemo(() => {
    const s = new Set();
    for (const emp of employees) {
      const raw = String(emp.ngayVaoLam || "").trim();
      if (raw.length < 7) continue;
      const y = raw.slice(0, 4);
      if (joinDateYearFilter && y !== joinDateYearFilter) continue;
      const m = raw.slice(5, 7);
      if (/^\d{2}$/.test(m)) s.add(m);
    }
    return Array.from(s).sort((a, b) => Number(a) - Number(b));
  }, [employees, joinDateYearFilter]);

  const {
    comboProductionDeptCatalog,
    getComboProductionDeptChartRank,
    persistComboProductionDeptOrder,
    comboChartData,
    comboChartDataOrdered,
    comboDashboardStats,
    comboChartRowsVisible,
    comboStatDetailEmployees,
    comboStatLabelByKey,
  } = useAttendanceComboChart({
    deferredFilteredEmployees,
    comboDashboardGroup,
    comboProductionDeptOrder,
    setComboProductionDeptOrder,
    comboChartDeptOrder,
    userEmailKey,
    showComboChartModal,
    comboChartBodyReady,
    setComboChartBodyReady,
    comboStatDetailKey,
    setComboStatDetailKey,
    normalizeDepartment,
    tl,
    tlComboStat,
  });

  const {
    handleExportAttendanceDateRange,
    handleEdit,
    handleUploadExcelWrapper,
    handleDownloadAttendanceExcelTemplate,
    handlePrintOvertimeList,
    handlePrintAttendanceList,
    handleExportBuCongExcel,
  } = useAttendanceListHandlers({
    user,
    userRole,
    userDepartments,
    t,
    tl,
    displayLocale,
    selectedDate,
    attendanceRootPath,
    setAlert,
    setShowEmployeeModal,
    setEmployeeModalRecord,
    setIsUploadingExcel,
    filteredEmployees,
    filterAttendanceListRows,
    exportRangeBusy,
    exportRangeFrom,
    exportRangeTo,
    setExportRangeBusy,
    setShowExportRangeModal,
    showExportRangeModal,
    exportRangeModalInitializedRef,
    setExportRangeFrom,
    setExportRangeTo,
    buCongEmployees,
  });

  const {
    canEditEmployee,
    showRowModalActions,
    canDeleteDayRecord,
    columnPlan,
  } = useAttendanceListSetup({
    user,
    userRole,
    userDepartments,
    searchParams,
    setSearchParams,
    employees,
    handleEdit,
  });

  const { handleDelete, handleDeleteAllData } = useAttendanceListMutations({
    user,
    userRole,
    userDepartments,
    selectedDate,
    attendanceRootPath,
    employeesRef,
    employeesLength: employees.length,
    setAlert,
    t,
  });

  const closeActionDropdown = useCallback(() => {
    setActionDropdownOpen(false);
  }, [setActionDropdownOpen]);

  const closePrintDropdown = useCallback(() => {
    setPrintDropdownOpen(false);
  }, [setPrintDropdownOpen]);

  const closeOffHolidayDropdown = useCallback(() => {
    setOffHolidayDropdownOpen(false);
  }, [setOffHolidayDropdownOpen]);

  const closeExportRangeModal = useCallback(() => {
    setShowExportRangeModal(false);
  }, [setShowExportRangeModal]);

  const {
    compareEmployeesOpen,
    compareEmployeesBusy,
    compareEmployeesResult,
    compareCriteria,
    setCompareCriteria,
    closeCompareEmployees,
    handleCompareEmployeesByDepartment,
    handleOpenCompareEmployees,
  } = useAttendanceCompareEmployees({
    attendanceRootPath,
    selectedDate,
    employees,
    normalizeDepartment,
    comboProductionDeptOrder,
    comboProductionDeptCatalog,
    setAlert,
    tl,
  });

  const filterDropdownPlacement = useAttendanceFilterDropdownPlacement(
    filterMenuDropdownOpen,
    filterDropdownAnchorRef,
  );
  const actionDropdownPlacement = useAttendanceActionDropdownPlacement(
    actionDropdownOpen,
    actionDropdownAnchorRef,
    closeActionDropdown,
  );
  const printDropdownPlacement = useAttendancePrintDropdownPlacement(
    printDropdownOpen,
    printDropdownAnchorRef,
    closePrintDropdown,
  );
  const offHolidayDropdownPlacement = useAttendanceOffHolidayDropdownPlacement(
    offHolidayDropdownOpen,
    offHolidayDropdownAnchorRef,
    closeOffHolidayDropdown,
  );

  const toolbarBranchValue = useMemo(
    () => ({
      navbarMobileMenuOpen,
      user,
      userRole,
      selectedDate,
      setSelectedDate,
      isOffDay,
      isHolidayDay,
      isCompensatoryDay,
      dayOffToolbarButtonTitle,
      offHolidayDropdownOpen,
      setOffHolidayDropdownOpen,
      offHolidayDropdownRef,
      offHolidayDropdownAnchorRef,
      offHolidayDropdownPanelRef,
      offHolidayDropdownPlacement,
      monthOffAndHoliday,
      monthOffDaysLoading,
      setOffDaysModalOpen,
      tl,
      attendanceRootPath,
      t,
      filterMenuRef,
      filterDropdownAnchorRef,
      filterMenuPanelRef,
      filterMenuDropdownOpen,
      setFilterMenuDropdownOpen,
      filterDropdownPlacement,
      filterOpen,
      setFilterOpen,
      loaiPhepFilter,
      setLoaiPhepFilter,
      joinDateYearFilter,
      setJoinDateYearFilter,
      joinDateMonthFilter,
      setJoinDateMonthFilter,
      joinDateYearOptions,
      joinDateMonthOptions,
      departmentListFilter,
      setDepartmentListFilter,
      isQuickNoCheckInActive,
      handleQuickNoCheckInFilter,
      handleOpenUnattendedPopup,
      setShowOnlyUnattendedFilter,
      setComboDashboardGroup,
      setShowComboChartModal,
      expandedSections,
      setExpandedSections,
      filterDepartmentSearch,
      setFilterDepartmentSearch,
      departments,
      allLeaveTypesSelectAllChecked,
      allLeaveTypeFilterValues,
      setAlert,
      actionDropdownOpen,
      setActionDropdownOpen,
      actionDropdownRef,
      actionDropdownAnchorRef,
      actionDropdownPanelRef,
      actionDropdownPlacement,
      printDropdownOpen,
      setPrintDropdownOpen,
      printDropdownRef,
      printDropdownAnchorRef,
      printDropdownPanelRef,
      printDropdownPlacement,
      isUploadingExcel,
      handleUploadExcelWrapper,
      handleDownloadAttendanceExcelTemplate,
      setShowExportRangeModal,
      showRowModalActions,
      setEmployeeModalRecord,
      setShowEmployeeModal,
      handleDeleteAllData,
      handlePrintOvertimeList,
      handlePrintAttendanceList,
    }),
    [
      navbarMobileMenuOpen,
      user,
      userRole,
      selectedDate,
      setSelectedDate,
      isOffDay,
      isHolidayDay,
      isCompensatoryDay,
      dayOffToolbarButtonTitle,
      offHolidayDropdownOpen,
      setOffHolidayDropdownOpen,
      offHolidayDropdownRef,
      offHolidayDropdownAnchorRef,
      offHolidayDropdownPanelRef,
      offHolidayDropdownPlacement,
      monthOffAndHoliday,
      monthOffDaysLoading,
      setOffDaysModalOpen,
      tl,
      attendanceRootPath,
      t,
      filterMenuRef,
      filterDropdownAnchorRef,
      filterMenuPanelRef,
      filterMenuDropdownOpen,
      setFilterMenuDropdownOpen,
      filterDropdownPlacement,
      filterOpen,
      setFilterOpen,
      loaiPhepFilter,
      setLoaiPhepFilter,
      joinDateYearFilter,
      setJoinDateYearFilter,
      joinDateMonthFilter,
      setJoinDateMonthFilter,
      joinDateYearOptions,
      joinDateMonthOptions,
      departmentListFilter,
      setDepartmentListFilter,
      isQuickNoCheckInActive,
      handleQuickNoCheckInFilter,
      handleOpenUnattendedPopup,
      setShowOnlyUnattendedFilter,
      setComboDashboardGroup,
      setShowComboChartModal,
      expandedSections,
      setExpandedSections,
      filterDepartmentSearch,
      setFilterDepartmentSearch,
      departments,
      allLeaveTypesSelectAllChecked,
      allLeaveTypeFilterValues,
      setAlert,
      actionDropdownOpen,
      setActionDropdownOpen,
      actionDropdownRef,
      actionDropdownAnchorRef,
      actionDropdownPanelRef,
      actionDropdownPlacement,
      printDropdownOpen,
      setPrintDropdownOpen,
      printDropdownRef,
      printDropdownAnchorRef,
      printDropdownPanelRef,
      printDropdownPlacement,
      isUploadingExcel,
      handleUploadExcelWrapper,
      handleDownloadAttendanceExcelTemplate,
      setShowExportRangeModal,
      showRowModalActions,
      setEmployeeModalRecord,
      setShowEmployeeModal,
      handleDeleteAllData,
      handlePrintOvertimeList,
      handlePrintAttendanceList,
    ],
  );

  const searchBranchValue = useMemo(
    () => ({
      searchResetKey,
      clearSearch,
      onDebouncedSearchChange,
    }),
    [searchResetKey, clearSearch, onDebouncedSearchChange],
  );

  const filteredDataBranchValue = useMemo(
    () => ({
      filteredEmployees,
      deferredFilteredEmployees,
      buCongEmployees,
      handleExportBuCongExcel,
    }),
    [
      filteredEmployees,
      deferredFilteredEmployees,
      buCongEmployees,
      handleExportBuCongExcel,
    ],
  );

  const employeeModalBranchValue = useMemo(
    () => ({
      showEmployeeModal,
      employeeModalRecord,
      setShowEmployeeModal,
      setEmployeeModalRecord,
    }),
    [
      showEmployeeModal,
      employeeModalRecord,
      setShowEmployeeModal,
      setEmployeeModalRecord,
    ],
  );

  const contentBranchValue = useMemo(
    () => ({
      selectedDate,
      setSelectedDate,
      employees,
      user,
      userRole,
      userDepartments,
      attendanceRootPath,
      setAlert,
      isCompensatoryDay,
      offDaysModalOpen,
      setOffDaysModalOpen,
      refreshMonthOffDays,
      tl,
      t,
      showComboChartModal,
      setShowComboChartModal,
      comboDashboardGroup,
      setComboDashboardGroup,
      displayLocale,
      columnPlan,
      deferredFilteredEmployees,
      showRowModalActions,
      canDeleteDayRecord,
      canEditEmployee,
      handleEdit,
      handleDelete,
      isOffDay,
      isHolidayDay,
    }),
    [
      selectedDate,
      setSelectedDate,
      employees,
      user,
      userRole,
      userDepartments,
      attendanceRootPath,
      setAlert,
      isCompensatoryDay,
      offDaysModalOpen,
      setOffDaysModalOpen,
      refreshMonthOffDays,
      tl,
      t,
      showComboChartModal,
      setShowComboChartModal,
      comboDashboardGroup,
      setComboDashboardGroup,
      displayLocale,
      columnPlan,
      deferredFilteredEmployees,
      showRowModalActions,
      canDeleteDayRecord,
      canEditEmployee,
      handleEdit,
      handleDelete,
      isOffDay,
      isHolidayDay,
    ],
  );

  const comboBranchValue = useMemo(
    () => ({
      selectedDate,
      setSelectedDate,
      comboProductionDeptCatalog,
      comboProductionDeptOrder,
      persistComboProductionDeptOrder,
      getComboProductionDeptChartRank,
      comboDashboardStats,
      comboChartData,
      comboChartBodyReady,
      comboChartRowsVisible,
      comboChartDataOrdered,
      comboStatDetailKey,
      setComboStatDetailKey,
      comboStatLabelByKey,
      comboStatDetailEmployees,
      compareEmployeesBusy,
      handleOpenCompareEmployees,
      comboDashboardGroup,
      setComboDashboardGroup,
      normalizeDepartment,
      tl,
      t,
    }),
    [
      selectedDate,
      setSelectedDate,
      comboProductionDeptCatalog,
      comboProductionDeptOrder,
      persistComboProductionDeptOrder,
      getComboProductionDeptChartRank,
      comboDashboardStats,
      comboChartData,
      comboChartBodyReady,
      comboChartRowsVisible,
      comboChartDataOrdered,
      comboStatDetailKey,
      setComboStatDetailKey,
      comboStatLabelByKey,
      comboStatDetailEmployees,
      compareEmployeesBusy,
      handleOpenCompareEmployees,
      comboDashboardGroup,
      setComboDashboardGroup,
      normalizeDepartment,
      tl,
      t,
    ],
  );

  useEffect(() => {
    if (!compareEmployeesOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") closeCompareEmployees();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compareEmployeesOpen, closeCompareEmployees]);

  useAttendanceListToolbarEffects({
    location,
    filterOpen,
    filterMenuDropdownOpen,
    printDropdownOpen,
    actionDropdownOpen,
    offHolidayDropdownOpen,
    filterMenuRef,
    filterMenuPanelRef,
    printDropdownRef,
    printDropdownPanelRef,
    actionDropdownRef,
    actionDropdownPanelRef,
    offHolidayDropdownRef,
    offHolidayDropdownPanelRef,
    setFilterMenuDropdownOpen,
    setPrintDropdownOpen,
    setActionDropdownOpen,
    setOffHolidayDropdownOpen,
    setFilterOpen,
    setNavbarMobileMenuOpen,
  });

  const handleSidebarOpenStatistics = useCallback(() => {
    startTransition(() => {
      setComboDashboardGroup("production");
      setShowComboChartModal(true);
    });
  }, [setComboDashboardGroup, setShowComboChartModal]);

  const statisticsSidebar = useAttendanceStatisticsSidebar();
  const registerStatistics = statisticsSidebar?.register;
  const unregisterStatistics = statisticsSidebar?.unregister;

  useEffect(() => {
    if (!registerStatistics) return undefined;
    registerStatistics({
      open: handleSidebarOpenStatistics,
      isOpen: showComboChartModal,
    });
    return () => unregisterStatistics?.();
  }, [
    registerStatistics,
    unregisterStatistics,
    handleSidebarOpenStatistics,
    showComboChartModal,
  ]);

  useEffect(() => {
    if (searchParams.get("openStatistics") !== "1") return;
    handleSidebarOpenStatistics();
    const next = new URLSearchParams(searchParams);
    next.delete("openStatistics");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, handleSidebarOpenStatistics]);

  return (
    <>
      <AttendanceHrPageShell>
        <div className="attendance-list-page hr-page-viewport hr-page-compact attendance-list-viewport w-full max-w-none">
          <AttendanceListHeader
            headerTitle={headerTitle}
            headerSubtitle={headerSubtitle}
            counterpartLinkTo={counterpartLinkTo}
            counterpartLinkLabelKey={counterpartLinkLabelKey}
            counterpartLinkLabelDefault={counterpartLinkLabelDefault}
            tl={tl}
          />

          <AlertMessage
            alert={alert}
            onClose={() => setAlert((a) => ({ ...a, show: false }))}
          />

          {showUnattendedPopup ? (
            <Suspense fallback={null}>
              <AttendanceUnattendedModal
                showUnattendedPopup
                unattendedEmployees={unattendedEmployees}
                closeUnattendedPopup={closeUnattendedPopup}
                unattendedSuppressSessionCheckbox={
                  unattendedSuppressSessionCheckbox
                }
                setUnattendedSuppressSessionCheckbox={
                  setUnattendedSuppressSessionCheckbox
                }
                setShowOnlyUnattendedFilter={setShowOnlyUnattendedFilter}
                selectedDate={selectedDate}
                displayLocale={displayLocale}
                tl={tl}
                t={t}
              />
            </Suspense>
          ) : null}

          {compareEmployeesOpen ? (
            <Suspense fallback={null}>
              <AttendanceCompareEmployeesModal
                isOpen
                onClose={closeCompareEmployees}
                compareBusy={compareEmployeesBusy}
                result={compareEmployeesResult}
                criteria={compareCriteria}
                onChangeCriteria={setCompareCriteria}
                onCompare={handleCompareEmployeesByDepartment}
                tl={tl}
              />
            </Suspense>
          ) : null}

          {showExportRangeModal ? (
            <Suspense fallback={null}>
              <AttendanceExportRangeModal
                isOpen
                onClose={closeExportRangeModal}
                exportRangeBusy={exportRangeBusy}
                exportRangeFrom={exportRangeFrom}
                exportRangeTo={exportRangeTo}
                onChangeFrom={setExportRangeFrom}
                onChangeTo={setExportRangeTo}
                onConfirmExport={handleExportAttendanceDateRange}
                tl={tl}
              />
            </Suspense>
          ) : null}

          <div className="hr-page-body">
            <AttendanceListSearchBranchContext.Provider
              value={searchBranchValue}
            >
              <AttendanceListToolbarBranchContext.Provider
                value={toolbarBranchValue}
              >
                <div className={cx(hrToolbarClass, "mb-1 sm:mb-0")}>
                  <AttendanceListToolbarSection />
                  <AttendanceListFilteredDataBranchContext.Provider
                    value={filteredDataBranchValue}
                  >
                    <div className="min-w-0 sm:flex sm:shrink-0 sm:items-center sm:justify-end">
                      <AttendanceListToolbarSearchCluster />
                    </div>
                  </AttendanceListFilteredDataBranchContext.Provider>
                </div>
                <AttendanceListEmployeeModalBranchContext.Provider
                  value={employeeModalBranchValue}
                >
                  <AttendanceListContentBranchContext.Provider
                    value={contentBranchValue}
                  >
                    <AttendanceListComboBranchContext.Provider
                      value={comboBranchValue}
                    >
                      <div className="hr-page-main">
                        <AttendanceListContentSection />
                        <AttendanceEmployeeFormHost />
                      </div>
                    </AttendanceListComboBranchContext.Provider>
                  </AttendanceListContentBranchContext.Provider>
                </AttendanceListEmployeeModalBranchContext.Provider>
              </AttendanceListToolbarBranchContext.Provider>
            </AttendanceListSearchBranchContext.Provider>
          </div>
        </div>
      </AttendanceHrPageShell>
    </>
  );
});

export default AttendanceList;
