/** Route dùng layout sidebar Sản xuất (menu ứng dụng thống nhất). */
export const APP_LAYOUT_PATHS = [
  "/",
  "/nhietdo",
  "/mold",
  "/qr-code-generator",
  "/form-library",
  "/s90d-production-report",
  "/s95h-production-report",
  "/r9j-production-report",
  "/performance",
  "/stock-variance",
  "/mc-defect-report",
  "/attendance-daily-report",
  "/attendance-list",
  "/seasonal-staff-attendance",
  "/attendance-salary",
  "/annual-leave",
  "/user-department",
  "/permission-catalog",
];

/**
 * Mục sidebar — `labelKey` = i18n (navbar.* hoặc attendanceList.*).
 * Section không có `sectionKey` thì không có tiêu đề (mục Trang chủ đứng đầu).
 * `tone` của section = màu nhận diện chung của cả nhóm (tiêu đề nhóm + icon mọi mục).
 * Mục chỉ đặt `tone` riêng khi không thuộc nhóm nào (Trang chủ).
 */
export const APP_NAV_SECTIONS = [
  {
    items: [
      {
        path: "/",
        labelKey: "appShell.home",
        labelDefault: "Trang chủ",
        tone: "blue",
      },
    ],
  },
  {
    sectionKey: "productionSidebar.sectionReports",
    tone: "blue",
    sectionDefault: "Tổng hợp báo cáo",
    items: [
      {
        path: "/s90d-production-report",
        labelKey: "navbar.s90dProductionReport",
        labelDefault: "Báo cáo sản lượng S90D",
      },
      {
        path: "/s95h-production-report",
        labelKey: "navbar.s95hProductionReport",
        labelDefault: "Báo cáo sản lượng S95H",
      },
      {
        path: "/r9j-production-report",
        labelKey: "navbar.r9jProductionReport",
        labelDefault: "Báo cáo sản lượng R9J",
      },
      {
        path: "/performance",
        labelKey: "navbar.caiTien",
        labelDefault: "Báo cáo cải tiến",
      },
      {
        path: "/mc-defect-report",
        labelKey: "navbar.mcDefectReport",
        labelDefault: "Báo cáo hàng lỗi",
      },
      {
        path: "/attendance-daily-report",
        labelKey: "navbar.attendanceDailyReport",
        labelDefault: "Báo cáo điểm danh ngày",
        appendTodayDate: true,
      },
    ],
  },
  {
    sectionKey: "productionSidebar.sectionManagement",
    tone: "orange",
    sectionDefault: "Quản lý sản xuất",
    items: [
      {
        path: "/nhietdo",
        labelKey: "navbar.nhietdo",
        labelDefault: "Quản lý nhiệt độ",
      },
      {
        path: "/mold",
        labelKey: "navbar.mold",
        labelDefault: "Quản lý khuôn",
      },
      {
        path: "/qr-code-generator",
        labelKey: "navbar.qrCodeGenerator",
        labelDefault: "Quản lý mã QR",
      },
      {
        path: "/form-library",
        labelKey: "navbar.formLibrary",
        labelDefault: "Kho biểu mẫu",
      },
    ],
  },
  {
    sectionKey: "productionSidebar.sectionHr",
    tone: "emerald",
    sectionDefault: "Nhân sự",
    items: [
      {
        path: "/attendance-list",
        labelKey: "attendanceList.sidebarAttendance",
        labelDefault: "Điểm danh",
      },
      {
        path: "/seasonal-staff-attendance",
        labelKey: "attendanceList.sidebarSeasonal",
        labelDefault: "Thời vụ",
        appendTodayDate: true,
      },
      {
        action: "openAttendanceStatistics",
        labelKey: "attendanceList.sidebarStatistics",
        labelDefault: "Thống kê",
      },
      {
        path: "/attendance-salary",
        labelKey: "attendanceList.sidebarWorkHours",
        labelDefault: "Giờ công",
        resolvePayrollPath: true,
      },
      {
        path: "/annual-leave",
        labelKey: "attendanceList.sidebarAnnualLeave",
        labelDefault: "Phép năm",
        resolveAnnualLeavePath: true,
      },
    ],
  },
  {
    sectionKey: "productionSidebar.sectionInventory",
    tone: "teal",
    sectionDefault: "Kiểm kê",
    items: [
      {
        path: "/stock-variance",
        labelKey: "navbar.inventoryDashboard",
        labelDefault: "Báo cáo chênh lệch kiểm kê",
      },
    ],
  },
  {
    sectionKey: "productionSidebar.sectionSystem",
    tone: "violet",
    sectionDefault: "Hệ thống",
    items: [
      {
        path: "/user-department",
        labelKey: "navbar.userDepartment",
        labelDefault: "Phân quyền User",
        adminOnly: true,
      },
      {
        path: "/permission-catalog",
        labelKey: "navbar.permissionCatalog",
        labelDefault: "Phân quyền & chức năng",
        adminOnly: true,
      },
    ],
  },
];
