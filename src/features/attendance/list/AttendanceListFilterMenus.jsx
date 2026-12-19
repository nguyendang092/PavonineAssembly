import { memo, useCallback, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { isAdminAccess } from "@/config/authRoles";
import AttendanceExportExcelButton from "../export/AttendanceExportExcelButton";
import { ATTENDANCE_LOAI_PHEP_OPTIONS } from "@/domain/hr/gioVaoTypeOptions";
import { ATTENDANCE_LEAVE_FILTER_NONE } from "../attendanceListShared";
import { useCloseDropdownOnScroll } from "@/hooks/useCloseDropdownOnScroll";
import AttendanceDepartmentFilterSection from "./AttendanceDepartmentFilterSection";
import { useAttendanceAdvancedFilterDraft } from "./useAttendanceAdvancedFilterDraft";
import Button from "@/components/ui/Button";
import ModalHeader from "@/components/ui/ModalHeader";
import {
  buttonClass,
  cx,
  inputClass,
  modalBackdropClass,
  modalPanelClass,
} from "@/components/ui/uiClasses";
import {
  LuCheck,
  LuListFilter,
  LuSlidersHorizontal,
  LuTrash2,
} from "react-icons/lu";

function ToolsMenuSection({ label, first = false }) {
  return (
    <div
      className={`shrink-0 bg-slate-50 px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 ${
        first ? "border-b border-gray-100" : "border-t border-b border-gray-100"
      }`}
    >
      {label}
    </div>
  );
}

function ToolsMenuItem({
  icon,
  title,
  hint,
  onClick,
  active = false,
  danger = false,
  disabled = false,
  as: Tag = "button",
  ...rest
}) {
  return (
    <Tag
      type={Tag === "button" ? "button" : undefined}
      disabled={disabled}
      onClick={onClick}
      className={`w-full shrink-0 border-b px-4 py-2.5 text-left flex items-center gap-3 transition disabled:cursor-not-allowed disabled:opacity-45 ${
        danger
          ? "text-red-700 hover:bg-red-50"
          : active
            ? "bg-blue-50 text-blue-700 font-semibold"
            : "text-gray-700 hover:bg-slate-50"
      }`}
      {...rest}
    >
      <span className="text-lg shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-sm">{title}</div>
        {hint ? <div className="text-xs text-gray-500">{hint}</div> : null}
      </div>
    </Tag>
  );
}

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
    setExpandedSections({});
  }, [
    clearDraftAndApplied,
    setShowOnlyUnattendedFilter,
    clearSearch,
    setExpandedSections,
  ]);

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
        <button
          ref={filterDropdownAnchorRef}
          type="button"
          onClick={() => setFilterMenuDropdownOpen(!filterMenuDropdownOpen)}
          className={buttonClass({
            variant: "primary",
            size: "sm",
            className: "w-full sm:w-auto",
          })}
        >
          <LuSlidersHorizontal aria-hidden />
          {tl("toolsMenu", "Công cụ")}
          {hasAnyFilters ? (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white/25 px-1 text-[10px]">
              ✓
            </span>
          ) : null}
        </button>

        {!navbarMobileMenuOpen &&
          filterMenuDropdownOpen &&
          filterDropdownPlacement &&
          createPortal(
            <div
              ref={filterMenuPanelRef}
              className="attendance-tools-dropdown attendance-toolbar-controls fixed flex flex-col overflow-hidden overscroll-contain rounded-lg border border-gray-200 bg-white shadow-2xl dark:border-slate-600 dark:bg-slate-900 sm:w-80"
              style={{
                zIndex: 50,
                top: filterDropdownPlacement.top,
                left: filterDropdownPlacement.left,
                width: filterDropdownPlacement.width,
                maxHeight: filterDropdownPlacement.maxHeight,
                minHeight: Math.min(filterDropdownPlacement.maxHeight, 420),
              }}
            >
              <div className="shrink-0 border-b border-[#1557b0] bg-[#1a73e8] px-4 py-2.5 text-sm font-bold text-white">
                {tl("toolsMenu", "Công cụ")}
              </div>
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
                <ToolsMenuSection
                  first
                  label={tl("toolsSectionFilter", "Bộ lọc")}
                />

                <ToolsMenuItem
                  icon="🔍"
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
                  icon="⚡"
                  title={t("attendanceList.quickFilter")}
                  hint={tl("notCheckedIn", "Nhân viên chưa điểm danh")}
                  active={isQuickNoCheckInActive}
                  onClick={() => {
                    handleQuickNoCheckInFilter();
                    closeToolsMenu();
                  }}
                />

                <ToolsMenuItem
                  icon="📋"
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
                  icon="🗑️"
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
                      <label className="w-full shrink-0 cursor-pointer border-b px-4 py-2.5 text-left flex items-center gap-3 text-gray-700 transition hover:bg-slate-50">
                        <span className="text-lg shrink-0">📤</span>
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-sm">
                            {isUploadingExcel
                              ? "Đang upload..."
                              : tl(
                                  "uploadExcelByDate",
                                  "Upload Excel theo ngày",
                                )}
                          </div>
                          <div className="text-xs text-gray-500">
                            {tl("importDataForDate", "Import dữ liệu cho ngày")}
                            : {selectedDate}
                          </div>
                        </div>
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
                      </label>
                    ) : null}

                    {isAdminAccess(user, userRole) ? (
                      <ToolsMenuItem
                        icon="📄"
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
                      icon="📥"
                      title={t("attendanceList.export", {
                        defaultValue: "Xuất Excel",
                      })}
                      onClick={() => {
                        const exportButton = document.querySelector(
                          '[title="Xuất Excel"]',
                        );
                        if (exportButton) exportButton.click();
                        closeToolsMenu();
                      }}
                    />

                    <ToolsMenuItem
                      icon="📅"
                      title={tl("exportExcelDateRange")}
                      onClick={() => {
                        setShowExportRangeModal(true);
                        closeToolsMenu();
                      }}
                    />

                    {showRowModalActions ? (
                      <ToolsMenuItem
                        icon="➕"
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
                        icon="🗑️"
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
                  icon="📋"
                  title={tl("printOvertimeRegistration", "In đăng ký tăng ca")}
                  onClick={() => {
                    handlePrintOvertimeList();
                    closeToolsMenu();
                  }}
                />

                <ToolsMenuItem
                  icon="📝"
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

        <div className="hidden">
          <AttendanceExportExcelButton
            data={filteredEmployees}
            selectedDate={selectedDate}
            title="Xuất Excel"
            onSuccess={(msg) =>
              setAlert({ show: true, type: "success", message: msg })
            }
            onError={(msg) =>
              setAlert({ show: true, type: "error", message: msg })
            }
          />
        </div>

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
                  <div className="mb-3">
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedSections((prev) => ({
                          ...prev,
                          leaveType: !prev.leaveType,
                        }));
                      }}
                      className="w-full flex items-center justify-between px-4 py-3 bg-green-50 hover:bg-green-100 rounded-lg font-semibold text-sm text-gray-800 transition-all duration-200 shadow-sm hover:shadow-md border border-green-200 dark:border-green-500/30 dark:bg-green-500/10 dark:text-slate-100 dark:hover:bg-green-500/20"
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-green-500 text-base">📋</span>
                        <span>{tl("leaveTypeFilter", "Loại phép")}</span>
                      </span>
                      <span className="text-green-600 font-bold">
                        {expandedSections.leaveType ? "▼" : "▶"}
                      </span>
                    </button>
                    {expandedSections.leaveType && (
                      <div className="border-2 border-green-100 rounded-lg mt-2 bg-white shadow-inner">
                        <div className="max-h-80 overflow-y-auto">
                          <label className="flex items-center px-3 py-2 hover:bg-green-50 cursor-pointer text-sm border-b-2 border-green-200 bg-green-50/50 font-semibold">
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
                              className="mr-2 w-4 h-4 cursor-pointer"
                            />
                            ✓ {tl("selectAll", "Chọn tất cả")}
                          </label>
                          <label className="flex items-center px-3 py-2 hover:bg-blue-50 cursor-pointer text-sm border-b border-gray-100">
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
                              className="mr-2 w-4 h-4 cursor-pointer"
                            />
                            {tl(
                              "leaveTypeFilterNone",
                              "Không có loại phép (chỉ giờ / trống)",
                            )}
                          </label>
                          {ATTENDANCE_LOAI_PHEP_OPTIONS.map((opt) => (
                            <label
                              key={opt.value}
                              className="flex items-center px-3 py-2 hover:bg-blue-50 cursor-pointer text-sm border-b border-gray-100 last:border-b-0"
                            >
                              <input
                                type="checkbox"
                                checked={draftLoaiPhepFilter.includes(
                                  opt.value,
                                )}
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
                                className="mr-2 w-4 h-4 cursor-pointer"
                              />
                              <span className="tabular-nums font-semibold text-gray-700">
                                {opt.shortLabel}
                              </span>
                              <span className="ml-1.5 text-gray-600">
                                — {opt.value}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Ngày vào làm */}
                  <div className="mb-3">
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedSections((prev) => ({
                          ...prev,
                          joinDate: !prev.joinDate,
                        }));
                      }}
                      className="w-full flex items-center justify-between px-4 py-3 bg-indigo-50 hover:bg-indigo-100 rounded-lg font-semibold text-sm text-gray-800 transition-all duration-200 shadow-sm hover:shadow-md border border-indigo-200 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-slate-100 dark:hover:bg-indigo-500/20"
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-indigo-500 text-base">📅</span>
                        <span>{tl("joinDate", "Ngày vào làm")}</span>
                      </span>
                      <span className="text-indigo-600 font-bold">
                        {expandedSections.joinDate ? "▼" : "▶"}
                      </span>
                    </button>

                    {expandedSections.joinDate && (
                      <div className="border-2 border-indigo-200 rounded-xl mt-2 bg-indigo-50/70 shadow-inner ring-1 ring-indigo-100/80">
                        <div className="px-3 pt-2 pb-1">
                          <p className="text-[11px] font-medium text-indigo-700/90">
                            {tl(
                              "joinDateFilterHint",
                              "Chọn năm trước sau đó chọn tháng.",
                            )}
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 px-3 pb-3">
                          <div className="rounded-lg border border-indigo-200 bg-white/90 px-2 py-2 shadow-sm">
                            <div className="text-[11px] font-bold text-indigo-800 mb-1 tracking-wide uppercase">
                              {tl("joinDateYear", "Năm vào làm")}
                            </div>
                            <select
                              value={draftJoinDateYearFilter}
                              onChange={(e) => {
                                setDraftJoinDateYearFilter(e.target.value);
                              }}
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
                          </div>

                          <div className="rounded-lg border border-sky-200 bg-white/90 px-2 py-2 shadow-sm">
                            <div className="text-[11px] font-bold text-sky-800 mb-1 tracking-wide uppercase">
                              {tl("joinDateMonth", "Tháng vào làm")}
                            </div>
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
                                  Tháng {Number(m)}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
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
