/**
 * Nguồn DUY NHẤT của Firebase Realtime Database Security Rules.
 *
 * Không sửa tay `firebase/database.rules.json` — sửa file này rồi chạy:
 *   npm run rules:build
 * Test `firebase/databaseRules.test.mjs` báo lỗi nếu file JSON lệch với nguồn này.
 *
 * Email Admin/HR cứng lấy từ `src/config/adminEmails.json` (app dùng chung file đó).
 */
import { readFileSync } from "node:fs";

export const ADMIN_EMAILS = JSON.parse(
  readFileSync(new URL("../src/config/adminEmails.json", import.meta.url), "utf8"),
).map((e) => String(e).trim().toLowerCase());

const SIGNED_IN = "auth != null";
const EMAIL = "auth.token.email.toLowerCase()";
/** Khoá `userRoleIndex` — phải khớp `userRoleIndexKey()` trong app (RTDB `replace` thay mọi lần xuất hiện). */
const ROLE_OF_USER = `root.child('userRoleIndex').child(${EMAIL}.replace('.', ',')).child('role').val()`;

/** Biểu thức: đã đăng nhập và là email cứng hoặc có một trong các vai trò `roles`. */
export function hasRole(roles) {
  const parts = [
    ...ADMIN_EMAILS.map((e) => `${EMAIL} == '${e}'`),
    ...roles.map((r) => `${ROLE_OF_USER} == '${r}'`),
  ];
  return `${SIGNED_IN} && auth.token.email != null && (${parts.join(" || ")})`;
}

const ADMIN_HR = hasRole(["admin", "hr"]);
const HR_EDITOR = hasRole(["admin", "hr", "manager"]);
const MANAGER = `${SIGNED_IN} && auth.token.email != null && ${ROLE_OF_USER} == 'manager'`;

/**
 * Bản ghi NV (`node` là biểu thức snapshot: newData / data / root.child(...)) thuộc một bộ phận
 * Manager được gán. Khoá bộ phận trong `userRoleIndex/{email}/departments` phải khớp
 * `userRoleIndexDeptKey()` trong app (chữ thường, `.` → `,`). Thiếu `boPhan` → lỗi biểu thức → chặn.
 */
function inManagerDepartment(node) {
  return `root.child('userRoleIndex').child(${EMAIL}.replace('.', ',')).child('departments').child(${node}.child('boPhan').val().toLowerCase().replace('.', ',')).exists()`;
}

/** Trường phép năm do HR nhập tay / lấy từ Excel — Manager không được đổi (chỉ đổi số tự tính lại được). */
export const ANNUAL_LEAVE_HR_FIELDS = [
  "mnvPrefix",
  "mnvSuffix",
  "fullName",
  "dateOfBirth",
  "subDepartment",
  "startWorkingDate",
  "annualLeaveAdjustment",
  "bonusAnnualLeaveEnv",
  "compensatoryDayOff",
  "hrAnnualLeaveUsed",
];

/** Các trường xác nhận tăng ca trong `{ngày}/_meta`, khoá theo id NV. */
const OT_PAPERWORK_FIELDS = ["earlyOtPaperwork", "lateOtPaperwork", "nightOtPaperwork"];

/**
 * `attendance` / `seasonalAttendance`: Admin/HR toàn quyền (kể cả xoá, `_meta` ngày off/lễ).
 * Manager: thêm / sửa NV thuộc bộ phận mình (cả bản cũ lẫn bản mới, nên không chuyển NV sang
 * bộ phận khác được), không xoá; xác nhận tăng ca từng NV bộ phận mình trong `_meta`.
 */
function attendanceRoot(rootName) {
  const otRule = {
    $empId: {
      ".write": `${MANAGER} && ${inManagerDepartment(`root.child('${rootName}').child($dateKey).child($empId)`)}`,
    },
  };
  return {
    ".read": SIGNED_IN,
    ".write": ADMIN_HR,
    $dateKey: {
      _meta: Object.fromEntries(OT_PAPERWORK_FIELDS.map((f) => [f, otRule])),
      $empKey: {
        ".write": `${MANAGER} && newData.exists() && ${inManagerDepartment("newData")} && (!data.exists() || ${inManagerDepartment("data")})`,
      },
    },
  };
}

/** Ai đăng nhập cũng đọc/ghi — dữ liệu sản xuất do công nhân / tổ trưởng nhập. */
const shared = { ".read": SIGNED_IN, ".write": SIGNED_IN };
/** Ai đăng nhập cũng đọc; chỉ Admin/HR/Manager ghi — dữ liệu nhân sự. */
const hrData = { ".read": SIGNED_IN, ".write": HR_EDITOR };
/** Ai đăng nhập cũng đọc; chỉ Admin/HR ghi — cấu hình, phân quyền. */
const adminManaged = { ".read": SIGNED_IN, ".write": ADMIN_HR };

export function buildDatabaseRules() {
  const rules = {
    // Nhân sự — Manager chỉ sửa NV bộ phận mình
    attendance: attendanceRoot("attendance"),
    seasonalAttendance: attendanceRoot("seasonalAttendance"),

    // Phép năm: trình duyệt của người sửa điểm danh cập nhật luôn (kể cả Manager).
    // Manager chỉ sửa bản ghi đã có, không đổi trường HR nhập; số liệu tính lại được bằng nút
    // «Tính lại» / lịch 0h nên Manager không làm sai lệch lâu dài được.
    annualLeave: {
      ".read": SIGNED_IN,
      ".write": ADMIN_HR,
      $year: {
        $empKey: {
          ".write": [
            MANAGER,
            "data.exists()",
            "newData.exists()",
            ...ANNUAL_LEAVE_HR_FIELDS.map(
              (f) => `newData.child('${f}').val() == data.child('${f}').val()`,
            ),
          ].join(" && "),
        },
      },
    },
    attendanceLeaveAgg: {
      ".read": SIGNED_IN,
      ".write": ADMIN_HR,
      $year: { $empKey: { ".write": MANAGER } },
    },
    annualLeaveDailySync: hrData,
    attendanceMonthly: adminManaged,

    // Sản xuất / kho
    areas: shared,
    bar: shared,
    details: shared,
    mcDefectReport: shared,
    molds: shared,
    ng: shared,
    r9j: shared,
    s90d: shared,
    s95h: shared,
    temperature_monitor: shared,
    warehouseInventoryDashboard: shared,

    // Cấu hình do Admin/HR quản lý
    formLibrary: adminManaged,
    performanceData: adminManaged,
    userDepartments: adminManaged,
    userRoleIndex: adminManaged,

    // Nhật ký thao tác: ai đăng nhập cũng thêm được dòng mới, không sửa/xoá; chỉ Admin/HR đọc.
    logs: {
      ".read": ADMIN_HR,
      $logId: { ".write": `${SIGNED_IN} && !data.exists() && newData.exists()` },
    },

    // Tuỳ chọn cá nhân: mỗi người chỉ đọc/ghi nhánh của chính mình.
    // Khoá phải khớp `safeUserSegment()` trong src/utils/chartOrderStorage.js (dấu chấm → "_").
    userPreferences: {
      $userKey: {
        ".read": `${SIGNED_IN} && auth.token.email != null && $userKey === ${EMAIL}.replace('.', '_')`,
        ".write": `${SIGNED_IN} && auth.token.email != null && $userKey === ${EMAIL}.replace('.', '_')`,
      },
    },
  };

  const sorted = Object.fromEntries(Object.keys(rules).sort().map((k) => [k, rules[k]]));
  return { rules: { ".read": false, ".write": false, ...sorted } };
}

export function serializeDatabaseRules() {
  return `${JSON.stringify(buildDatabaseRules(), null, 2)}\n`;
}
