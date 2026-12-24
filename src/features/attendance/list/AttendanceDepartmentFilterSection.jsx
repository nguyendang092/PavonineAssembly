import { memo, useCallback, useMemo } from "react";
import { LuBuilding2 } from "react-icons/lu";
import AdvancedFilterSection, {
  advancedFilterCheckboxClass,
  advancedFilterOptionClass,
  advancedFilterSelectAllClass,
} from "./AdvancedFilterSection";

function AttendanceDepartmentFilterSection({
  departments,
  departmentListFilter,
  setDepartmentListFilter,
  filterDepartmentSearch,
  setFilterDepartmentSearch,
  expandedSections,
  setExpandedSections,
  tl,
  t,
}) {
  const searchLower = filterDepartmentSearch.trim().toLowerCase();

  const visibleDepartments = useMemo(
    () =>
      departments.filter((dept) => dept.toLowerCase().includes(searchLower)),
    [departments, searchLower],
  );

  const selectedDepartmentSet = useMemo(
    () => new Set(departmentListFilter),
    [departmentListFilter],
  );

  const allVisibleSelected =
    visibleDepartments.length > 0 &&
    visibleDepartments.every((dept) => selectedDepartmentSet.has(dept));

  const toggleExpanded = useCallback(() => {
    setExpandedSections((prev) => ({
      ...prev,
      department: !prev.department,
    }));
  }, [setExpandedSections]);

  const toggleAllVisible = useCallback(
    (checked) => {
      setDepartmentListFilter((prev) => {
        if (checked) {
          const next = new Set(prev);
          for (const dept of visibleDepartments) next.add(dept);
          return [...next];
        }
        const hide = new Set(visibleDepartments);
        return prev.filter((dept) => !hide.has(dept));
      });
    },
    [setDepartmentListFilter, visibleDepartments],
  );

  const toggleDepartment = useCallback(
    (dept, checked) => {
      setDepartmentListFilter((prev) => {
        if (checked) {
          if (prev.includes(dept)) return prev;
          return [...prev, dept];
        }
        if (!prev.includes(dept)) return prev;
        return prev.filter((item) => item !== dept);
      });
    },
    [setDepartmentListFilter],
  );

  return (
    <AdvancedFilterSection
      icon={LuBuilding2}
      label={tl("department", "Bộ phận")}
      count={departmentListFilter.length}
      open={expandedSections.department}
      onToggle={toggleExpanded}
    >
      <input
        type="text"
        value={filterDepartmentSearch}
        onChange={(e) => setFilterDepartmentSearch(e.target.value)}
        placeholder={t("attendanceList.searchDepartment")}
        aria-label={t("attendanceList.searchDepartment")}
        className="h-9 w-full border-b border-slate-200 bg-transparent px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-brand-500 dark:border-slate-700 dark:text-slate-100"
      />
      <div className="max-h-80 overflow-y-auto">
        {departments.length === 0 ? (
          <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">
            {tl("noData", "Không có dữ liệu")}
          </div>
        ) : (
          <>
            <label className={advancedFilterSelectAllClass}>
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={(e) => toggleAllVisible(e.target.checked)}
                className={advancedFilterCheckboxClass}
              />
              {tl("selectAll", "Chọn tất cả")}
            </label>
            {visibleDepartments.map((dept) => (
              <label key={dept} className={advancedFilterOptionClass}>
                <input
                  type="checkbox"
                  checked={selectedDepartmentSet.has(dept)}
                  onChange={(e) => toggleDepartment(dept, e.target.checked)}
                  className={advancedFilterCheckboxClass}
                />
                {dept}
              </label>
            ))}
          </>
        )}
      </div>
    </AdvancedFilterSection>
  );
}

export default memo(AttendanceDepartmentFilterSection);
