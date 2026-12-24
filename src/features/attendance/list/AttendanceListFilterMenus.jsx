import { memo, useCallback, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { isAdminAccess } from "@/config/authRoles";
import { downloadAttendanceDiemDanhExcel } from "../export/attendanceDiemDanhExcelExport";
import { ATTENDANCE_LOAI_PHEP_OPTIONS } from "@/domain/hr/gioVaoTypeOptions";
import { ATTENDANCE_LEAVE_FILTER_NONE } from "../attendanceListShared";
import { useCloseDropdownOnScroll } from "@/hooks/useCloseDropdownOnScroll";
import AttendanceDepartmentFilterSection from "./AttendanceDepartmentFilterSection";
import AdvancedFilterSection, {
  advancedFilterCheckboxClass,
  advancedFilterOptionClass,
  advancedFilterSelectAllClass,
} from "./AdvancedFilterSection";
import { useAttendanceAdvancedFilterDraft } from "./useAttendanceAdvancedFilterDraft";
import Button from "@/components/ui/Button";
import ModalHeader from "@/components/ui/ModalHeader";
import {
  cx,
  inputClass,
  modalBackdropClass,
  modalPanelClass,
} from "@/components/ui/uiClasses";
import {
  ToolsMenuHeader,
  ToolsMenuItem,
  ToolsMenuSection,
  ToolsMenuTrigger,
  toolsMenuPanelClass,
} from "@/components/ui/ToolsMenu";
import {
  LuCalendarRange,
  LuCheck,
  LuClipboardList,
  LuEraser,
  LuFileText,
  LuListChecks,
  LuListFilter,
  LuPrinter,
  LuTrash2,
  LuUpload,
  LuUserPlus,
  LuUserX,
  LuDownload,
} from "react-icons/lu";

function AttendanceListFilterMenus({
  tl,
  t,
  navbarMobileMenuOpen,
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
  clearSearch,
  expandedSections,
  setExpandedSections,
  filterDepartmentSearch,
  setFilterDepartmentSearch,
  departments,
  allLeaveTypesSelectAllChecked,
  allLeaveTypeFilterValues,
  user,
  userRole,
  selectedDate,
  filteredEmployees,
  setAlert,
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
}) {
  const hasAdvancedFilters =
    loaiPhepFilter.length > 0 ||
    departmentListFilter.length > 0 ||
    Boolean(joinDateYearFilter) ||
    Boolean(joinDateMonthFilter);
  const hasAnyFilters = hasAdvancedFilters || isQuickNoCheckInActive;

  const {
    draftDepartmentListFilter,
    setDraftDepartmentListFilter,
    draftLoaiPhepFilter,
    setDraftLoaiPhepFilter,
    draftJoinDateYearFilter,
    setDraftJoinDateYearFilter,
    draftJoinDateMonthFilter,
    setDraftJoinDateMonthFilter,
    applyDraft,
    clearDraftAndApplied,
    draftDirty,
  } = useAttendanceAdvancedFilterDraft({
    filterOpen,
    departmentListFilter,
    loaiPhepFilter,
    joinDateYearFilter,
    joinDateMonthFilter,
    setDepartmentListFilter,
    setLoaiPhepFilter,
    setJoinDateYearFilter,
    setJoinDateMonthFilter,
  });

  const draftAllLeaveTypesSelectAllChecked = useMemo(
    () =>
      allLeaveTypeFilterValues.length > 0 &&
      allLeaveTypeFilterValues.every((value) =>
        draftLoaiPhepFilter.includes(value),
      ),
    [allLeaveTypeFilterValues, draftLoaiPhepFilter],
  );

  const clearAllFilters = useCallback(() => {
    clearDraftAndApplied();
    setShowOnlyUnattendedFilter(false);
    clearSearch();
    setExpandedSections({ department: true });
  }, [
    clearDraftAndApplied,
    setShowOnlyUnattendedFilter,
    clearSearch,
    setExpandedSections,
  ]);

  const handleExportExcel = useCallback(async () => {
    try {
      await downloadAttendanceDiemDanhExcel({
        data: filteredEmployees,
        selectedDate,
      });
      setAlert({
        show: true,
        type: "success",
        message: tl("exportExcelSuccess", "Đã xuất Excel."),
      });
    } catch (err) {
      console.error("Export Excel Error:", err);
      setAlert({
        show: true,
        type: "error",
        message: tl(
          "exportExcelFail",
          "Không thể xuất Excel. Vui lòng thử lại.",
        ),
      });
    }
  }, [filteredEmployees, selectedDate, setAlert, tl]);

  const handleCancelAdvancedFilter = useCallback(() => {
    setFilterOpen(false);
  }, [setFilterOpen]);

  const handleSaveAdvancedFilter = useCallback(() => {
    if (draftDirty) applyDraft();
    setFilterOpen(false);
  }, [applyDraft, draftDirty, setFilterOpen]);

  const closeToolsMenu = useCallback(() => {
    setFilterMenuDropdownOpen(false);
  }, [setFilterMenuDropdownOpen]);

  useCloseDropdownOnScroll(
    filterMenuDropdownOpen,
    filterMenuPanelRef,
    closeToolsMenu,
  );

  useEffect(() => {
    if (!filterOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setFilterOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filterOpen, setFilterOpen]);

  return (
    <>
      <div
        ref={filterMenuRef}
        className="attendance-filter-menu relative min-w-0 shrink-0"
      >
        <ToolsMenuTrigger
          ref={filterDropdownAnchorRef}
          open={filterMenuDropdownOpen}
          onClick={() => setFilterMenuDropdownOpen(!filterMenuDropdownOpen)}
          label={tl("toolsMenu", "Công cụ")}
          badge={
            hasAnyFilters ? <LuCheck aria-hidden className="h-3 w-3" /> : null
          }
        />

        {!navbarMobileMenuOpen &&
          filterMenuDropdownOpen &&
          filterDropdownPlacement &&
          createPortal(
            <div
              ref={filterMenuPanelRef}
              className={cx(toolsMenuPanelClass, "sm:w-80")}
              style={{
                zIndex: 50,
                top: filterDropdownPlacement.top,
                left: filterDropdownPlacement.left,
                width: filterDropdownPlacement.width,
                maxHeight: filterDropdownPlacement.maxHeight,
                minHeight: Math.min(filterDropdownPlacement.maxHeight, 420),
              }}
            >
              <ToolsMenuHeader>{tl("toolsMenu", "Công cụ")}</ToolsMenuHeader>
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
                <ToolsMenuSection
                  first
                  label={tl("toolsSectionFilter", "Bộ lọc")}
                />

                <ToolsMenuItem
                  icon={LuListFilter}
                  title={t("attendanceList.advancedFilter")}
                  hint={tl(
                    "advancedFilterDesc",
                    "Bộ phận, Loại phép, Ngày vào làm",
                  )}
                  active={hasAdvancedFilters}
                  onClick={() => {
                    setFilterOpen(true);
                    closeToolsMenu();
                  }}
                />

                <ToolsMenuItem
                  icon={LuUserX}
                  title={t("attendanceList.quickFilter")}
                  hint={tl("notCheckedIn", "Nhân viên chưa điểm danh")}
                  active={isQuickNoCheckInActive}
                  onClick={() => {
                    handleQuickNoCheckInFilter();
                    closeToolsMenu();
                  }}
                />

                <ToolsMenuItem
                  icon={LuClipboardList}
                  title={tl("openUnattendedPopup", "Danh sách chưa điểm danh")}
                  hint={tl(
                    "openUnattendedPopupHint",
                    "Hiện lại hộp thông báo đã đóng.",
                  )}
                  onClick={() => {
                    handleOpenUnattendedPopup();
                    closeToolsMenu();
                  }}
                />

                <ToolsMenuItem
                  icon={LuEraser}
                  title={t("attendanceList.clearFilter")}
                  hint={tl("resetAllFilters", "Reset tất cả bộ lọc")}
                  disabled={!hasAnyFilters}
                  danger
                  onClick={() => {
                    if (!hasAnyFilters) return;
                    clearAllFilters();
                    closeToolsMenu();
                  }}
                />

                {user ? (
                  <>
                    <ToolsMenuSection
                      label={tl("toolsSectionActions", "Chức năng")}
                    />

                    {isAdminAccess(user, userRole) ? (
                      <ToolsMenuItem
                        as="label"
                        icon={LuUpload}
                        disabled={isUploadingExcel}
                        title={
                          isUploadingExcel
                            ? tl("uploadingExcel", "Đang tải lên...")
                            : tl("uploadExcelByDate", "Upload Excel theo ngày")
                        }
                        hint={`${tl("importDataForDate", "Import dữ liệu cho ngày")}: ${selectedDate}`}
                      >
                        <input
                          type="file"
                          accept=".xlsx,.xls"
                          disabled={isUploadingExcel}
                          onChange={(e) => {
                            handleUploadExcelWrapper(e);
                            closeToolsMenu();
                          }}
                          className="hidden"
                        />
                      </ToolsMenuItem>
                    ) : null}

                    {isAdminAccess(user, userRole) ? (
                      <ToolsMenuItem
                        icon={LuFileText}
                        title={tl(
                          "downloadExcelTemplate",
                          "Tải mẫu Excel (đồng bộ xuất)",
                        )}
                        onClick={() => {
                          void handleDownloadAttendanceExcelTemplate();
                          closeToolsMenu();
                        }}
                      />
                    ) : null}

                    <ToolsMenuItem
                      icon={LuDownload}
                      title={t("attendanceList.export", {
                        defaultValue: "Xuất Excel",
                      })}
                      onClick={() => {
                        void handleExportExcel();
                        closeToolsMenu();
                      }}
                    />

                    <ToolsMenuItem
                      icon={LuCalendarRange}
                      title={tl("exportExcelDateRange")}
                      onClick={() => {
                        setShowExportRangeModal(true);
                        closeToolsMenu();
                      }}
                    />

                    {showRowModalActions ? (
                      <ToolsMenuItem
                        icon={LuUserPlus}
                        title={tl("addNew", "Thêm mới")}
                        onClick={() => {
                          setEmployeeModalRecord(null);
                          setShowEmployeeModal(true);
                          closeToolsMenu();
                        }}
                      />
                    ) : null}

                    {isAdminAccess(user, userRole) ? (
                      <ToolsMenuItem
                        icon={LuTrash2}
                        title={tl("deleteAllData", "Xóa toàn bộ dữ liệu")}
                        hint={`${selectedDate}`}
                        danger
                        onClick={() => {
                          handleDeleteAllData();
                          closeToolsMenu();
                        }}
                      />
                    ) : null}
                  </>
                ) : null}

                <ToolsMenuSection label={tl("toolsSectionPrint", "In")} />

                <ToolsMenuItem
                  icon={LuListChecks}
                  title={tl("printOvertimeRegistration", "In đăng ký tăng ca")}
                  onClick={() => {
                    handlePrintOvertimeList();
                    closeToolsMenu();
                  }}
                />

                <ToolsMenuItem
                  icon={LuPrinter}
                  title={tl("printAttendanceList", "In danh sách chấm công")}
                  onClick={() => {
                    handlePrintAttendanceList();
                    closeToolsMenu();
                  }}
                />
              </div>
            </div>,
            document.body,
          )}

        {/* Filter Modal — portal + z cao: tránh nằm trong .attendance-filter-menu nên bị cắt hoặc đè bởi sibling cùng stacking */}
        {filterOpen &&
          createPortal(
            <div
              className={modalBackdropClass}
              style={{ zIndex: "var(--z-modal-content, 1210)" }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="attendance-advanced-filter-title"
              onClick={() => setFilterOpen(false)}
            >
              <div
                className={cx(
                  modalPanelClass,
                  "h-[min(620px,85vh)] min-h-0 max-w-md",
                )}
                onClick={(e) => e.stopPropagation()}
              >
                <ModalHeader
                  emphasis="solid"
                  title={t("attendanceList.advancedFilter")}
                  titleId="attendance-advanced-filter-title"
                  icon={LuListFilter}
                  onClose={() => setFilterOpen(false)}
                  subtitle={
                    <>
                      {tl(
                        "advancedFilterSaveHint",
                        "Chọn điều kiện lọc • Bấm Lưu để áp dụng lên bảng",
                      )}
                      {draftDirty ? (
                        <span className="ml-1.5 inline-flex rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                          {tl("advancedFilterDraft", "Chưa lưu")}
                        </span>
                      ) : null}
                    </>
                  }
                />

                {/* Content — chiều cao cố định theo khung modal; cuộn bên trong */}
                <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-4">
                  <AttendanceDepartmentFilterSection
                    departments={departments}
                    departmentListFilter={draftDepartmentListFilter}
                    setDepartmentListFilter={setDraftDepartmentListFilter}
                    filterDepartmentSearch={filterDepartmentSearch}
                    setFilterDepartmentSearch={setFilterDepartmentSearch}
                    expandedSections={expandedSections}
                    setExpandedSections={setExpandedSections}
                    tl={tl}
                    t={t}
                  />

                  {/* Loại phép */}
                  <AdvancedFilterSection
                    icon={LuClipboardList}
                    label={tl("leaveTypeFilter", "Loại phép")}
                    count={draftLoaiPhepFilter.length}
                    open={expandedSections.leaveType}
                    onToggle={() =>
                      setExpandedSections((prev) => ({
                        ...prev,
                        leaveType: !prev.leaveType,
                      }))
                    }
                  >
                    <div className="max-h-80 overflow-y-auto">
                      <label className={advancedFilterSelectAllClass}>
                        <input
                          type="checkbox"
                          checked={draftAllLeaveTypesSelectAllChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setDraftLoaiPhepFilter([
                                ...allLeaveTypeFilterValues,
                              ]);
                            } else {
                              const remove = allLeaveTypeFilterValues;
                              setDraftLoaiPhepFilter((prev) => {
                                if (remove.length === 0) return prev;
                                const rm = new Set(remove);
                                return prev.filter((x) => !rm.has(x));
                              });
                            }
                          }}
                          className={advancedFilterCheckboxClass}
                        />
                        {tl("selectAll", "Chọn tất cả")}
                      </label>
                      <label className={advancedFilterOptionClass}>
                        <input
                          type="checkbox"
                          checked={draftLoaiPhepFilter.includes(
                            ATTENDANCE_LEAVE_FILTER_NONE,
                          )}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setDraftLoaiPhepFilter((prev) => [
                                ...prev,
                                ATTENDANCE_LEAVE_FILTER_NONE,
                              ]);
                            } else {
                              setDraftLoaiPhepFilter((prev) =>
                                prev.filter(
                                  (x) => x !== ATTENDANCE_LEAVE_FILTER_NONE,
                                ),
                              );
                            }
                          }}
                          className={advancedFilterCheckboxClass}
                        />
                        {tl(
                          "leaveTypeFilterNone",
                          "Không có loại phép (chỉ giờ / trống)",
                        )}
                      </label>
                      {ATTENDANCE_LOAI_PHEP_OPTIONS.map((opt) => (
                        <label
                          key={opt.value}
                          className={advancedFilterOptionClass}
                        >
                          <input
                            type="checkbox"
                            checked={draftLoaiPhepFilter.includes(opt.value)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setDraftLoaiPhepFilter((prev) => [
                                  ...prev,
                                  opt.value,
                                ]);
                              } else {
                                setDraftLoaiPhepFilter((prev) =>
                                  prev.filter((v) => v !== opt.value),
                                );
                              }
                            }}
                            className={advancedFilterCheckboxClass}
                          />
                          <span className="font-semibold tabular-nums">
                            {opt.shortLabel}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            — {opt.value}
                          </span>
                        </label>
                      ))}
                    </div>
                  </AdvancedFilterSection>

                  {/* Ngày vào làm */}
                  <AdvancedFilterSection
                    icon={LuCalendarRange}
                    label={tl("joinDate", "Ngày vào làm")}
                    count={draftJoinDateYearFilter ? 1 : 0}
                    open={expandedSections.joinDate}
                    onToggle={() =>
                      setExpandedSections((prev) => ({
                        ...prev,
                        joinDate: !prev.joinDate,
                      }))
                    }
                  >
                    <div className="space-y-2 p-3">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {tl(
                          "joinDateFilterHint",
                          "Chọn năm trước sau đó chọn tháng.",
                        )}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                            {tl("joinDateYear", "Năm vào làm")}
                          </span>
                          <select
                            value={draftJoinDateYearFilter}
                            onChange={(e) =>
                              setDraftJoinDateYearFilter(e.target.value)
                            }
                            className={inputClass}
                          >
                            <option value="">
                              {tl("joinDateAllYears", "Tất cả")}
                            </option>
                            {joinDateYearOptions.map((y) => (
                              <option key={y} value={y}>
                                {y}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                            {tl("joinDateMonth", "Tháng vào làm")}
                          </span>
                          <select
                            value={draftJoinDateMonthFilter}
                            onChange={(e) =>
                              setDraftJoinDateMonthFilter(e.target.value)
                            }
                            disabled={!draftJoinDateYearFilter}
                            className={inputClass}
                          >
                            <option value="">
                              {tl("joinDateAllMonths", "Tất cả")}
                            </option>
                            {joinDateMonthOptions.map((m) => (
                              <option key={m} value={m}>
                                {tl("joinDateMonthOption", "Tháng {{month}}", {
                                  month: Number(m),
                                })}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>
                  </AdvancedFilterSection>
                </div>

                {/* Footer — luôn một hàng (tránh sm:flex + w-full làm nút chồng dọc) */}
                <div className="flex shrink-0 flex-row flex-nowrap items-stretch gap-2 border-t border-slate-200/80 bg-slate-50/80 px-5 py-3.5 dark:border-slate-700/80 dark:bg-slate-800/40">
                  <Button
                    variant="ghost"
                    icon={LuTrash2}
                    onClick={clearAllFilters}
                    className="min-w-0 flex-1 px-2"
                  >
                    {tl("clearAll", "Xóa tất cả")}
                  </Button>
                  <Button
                    onClick={handleCancelAdvancedFilter}
                    className="min-w-0 flex-1 px-2"
                  >
                    {t("attendanceList.cancel", { defaultValue: "Hủy" })}
                  </Button>
                  <Button
                    variant="primary"
                    icon={LuCheck}
                    onClick={handleSaveAdvancedFilter}
                    className="min-w-0 flex-1 px-2"
                  >
                    {tl("saveFilters", "Lưu")}
                  </Button>
                </div>
              </div>
            </div>,
            document.body,
          )}
      </div>
    </>
  );
}

export default memo(AttendanceListFilterMenus);
