import {
  attendanceDayRowSnapshotEqual,
  reconcileAttendanceDayRowsFromRaw,
} from "@/domain/hr/mergeAttendanceDayRows";
import {
  businessEmployeeCode,
  attendanceMnvStorageKey,
} from "@/domain/hr/employeeRecord";
import {
  getEarlyOtPaperworkFromRaw,
  getIsCompensatoryDayFromRaw,
  getIsHolidayDayFromRaw,
  getLateOtPaperworkFromRaw,
  getNightOtPaperworkFromRaw,
  getIsOffDayFromRaw,
} from "@/domain/hr/dayMeta";
import {
  resolveEffectivePayrollEarlyOtPaperwork,
  sanitizeEarlyOtPaperworkById,
} from "@/domain/hr/earlyOtMeta";
import {
  resolveEffectivePayrollNightOtPaperwork,
  sanitizeNightOtPaperworkById,
} from "@/domain/hr/nightOtMeta";

import { PAYROLL_EMP } from "@/domain/hr/payrollEmployeeFields";
import { isSeasonalAttendanceRoot } from "@/domain/hr/seasonalStt";

function normalizePayrollMonthRowIdKey(key) {
  return String(key ?? "").trim();
}

function buildPayrollMonthChunkRowLookupForRaw(employees) {
  const lookup = new Map();
  for (const emp of employees ?? []) {
    const keys = new Set();
    const add = (v) => {
      const k = normalizePayrollMonthRowIdKey(v);
      if (k) keys.add(k);
    };
    add(emp.monthEmployeeKey);
    add(businessEmployeeCode(emp));
    add(attendanceMnvStorageKey(emp.mnv));
    add(attendanceMnvStorageKey(emp.businessId));
    add(emp.id);
    const id = String(emp.id ?? "").trim();
    if (id.startsWith("emp_")) add(id.slice(4));
    for (const k of keys) {
      if (!lookup.has(k)) lookup.set(k, emp);
    }
  }
  return lookup;
}

/** Map khóa tra cứu trong chunk ngày — ưu tiên Firebase id, tránh ghi đè trùng MNV. */
export function buildPayrollMonthByMonthEmployeeKeyMap(employees) {
  const map = new Map();
  for (const emp of employees ?? []) {
    const id = normalizePayrollMonthRowIdKey(emp?.id);
    if (id) map.set(id, emp);

    const canonical = normalizePayrollMonthRowIdKey(emp?.monthEmployeeKey);
    if (canonical && !map.has(canonical)) map.set(canonical, emp);

    const mnv = businessEmployeeCode(emp);
    if (mnv && !map.has(mnv)) map.set(mnv, emp);
  }
  return map;
}

/**
 * Chỉ giữ trường cần cho bảng giờ công tháng — giảm heap khi ghép ~31 ngày.
 * Đồng bộ với `ATTENDANCE_DAY_UI_ROW_KEYS` + cờ payroll OT trên row.
 */
const PAYROLL_MONTH_SLIM_KEYS = [
  PAYROLL_EMP.STT,
  "sttThoiVu",
  PAYROLL_EMP.MNV,
  PAYROLL_EMP.MVT,
  PAYROLL_EMP.DEPT_CODE,
  PAYROLL_EMP.EMPLOYEE_NAME,
  PAYROLL_EMP.DEPARTMENT,
  PAYROLL_EMP.JOIN_DATE,
  PAYROLL_EMP.CONTRACT_DATE,
  PAYROLL_EMP.TIME_IN,
  PAYROLL_EMP.TIME_OUT,
  PAYROLL_EMP.LUNCH_OT_HOURS,
  PAYROLL_EMP.DRIVER_OT_MINUTES,
  PAYROLL_EMP.DRIVER_NIGHT_OT_MINUTES,
  PAYROLL_EMP.SHIFT,
  PAYROLL_EMP.LEAVE_TYPE,
  PAYROLL_EMP.COMP_LEAVE_ALLOWED,
  "businessId",
  "includeTapVuInWorkingHours",
  "includeThaiSanInWorkingHours",
  "includeTaiXeInWorkingHours",
  "includeTaiXeTongInWorkingHours",
  "includeTsNvInWorkingHours",
  PAYROLL_EMP.PAYROLL_EARLY_OT_PAPERWORK,
  PAYROLL_EMP.PAYROLL_LATE_OT_EXCLUDED,
  PAYROLL_EMP.PAYROLL_NIGHT_OT_PAPERWORK,
];

function shallowStringRecordEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  const ak = Object.keys(a);
  if (ak.length !== Object.keys(b).length) return false;
  for (const k of ak) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}

/** Giữ reference dòng payroll khi base + cờ TC sớm/muộn không đổi. */
export function reconcilePayrollEmployeesFromBase(
  prevRows,
  baseEmployees,
  earlyOtPaperworkById,
  lateOtExcludedById,
  nightOtPaperworkById = {},
) {
  const prevById = new Map();
  for (const row of prevRows || []) {
    if (row?.id != null) prevById.set(row.id, row);
  }

  const next = baseEmployees.map((e) => {
    const payrollEarlyOtPaperwork = resolveEffectivePayrollEarlyOtPaperwork(
      e,
      earlyOtPaperworkById[e.id],
    );
    const payrollLateOtExcluded = lateOtExcludedById[e.id];
    const payrollNightOtPaperwork = resolveEffectivePayrollNightOtPaperwork(
      e,
      nightOtPaperworkById[e.id],
    );
    const candidate = {
      ...e,
      [PAYROLL_EMP.PAYROLL_EARLY_OT_PAPERWORK]: payrollEarlyOtPaperwork,
      [PAYROLL_EMP.PAYROLL_LATE_OT_EXCLUDED]: payrollLateOtExcluded,
      [PAYROLL_EMP.PAYROLL_NIGHT_OT_PAPERWORK]: payrollNightOtPaperwork,
    };
    const prior = prevById.get(e.id);
    if (
      prior &&
      attendanceDayRowSnapshotEqual(prior, candidate) &&
      prior[PAYROLL_EMP.PAYROLL_EARLY_OT_PAPERWORK] ===
        payrollEarlyOtPaperwork &&
      prior[PAYROLL_EMP.PAYROLL_LATE_OT_EXCLUDED] === payrollLateOtExcluded &&
      prior[PAYROLL_EMP.PAYROLL_NIGHT_OT_PAPERWORK] === payrollNightOtPaperwork
    ) {
      return prior;
    }
    return candidate;
  });

  const prev = prevRows || [];
  if (
    prev.length === next.length &&
    prev.every((row, index) => row === next[index])
  ) {
    return prev;
  }
  return next;
}

function sortPayrollEmployeesStable(rows) {
  return [...rows].sort((a, b) => {
    const aStt = Number(a?.sttThoiVu ?? a?.stt);
    const bStt = Number(b?.sttThoiVu ?? b?.stt);
    const aSttNorm = Number.isFinite(aStt) ? aStt : Number.POSITIVE_INFINITY;
    const bSttNorm = Number.isFinite(bStt) ? bStt : Number.POSITIVE_INFINITY;
    return aSttNorm - bSttNorm;
  });
}

function slimPayrollMonthEmployeeRecord(emp) {
  if (!emp || typeof emp !== "object") return emp;
  const o = {};
  if (emp.id != null) o.id = emp.id;
  o.monthEmployeeKey = normalizePayrollMonthRowIdKey(
    businessEmployeeCode(emp) || String(emp.id ?? ""),
  );
  for (const k of PAYROLL_MONTH_SLIM_KEYS) {
    if (Object.prototype.hasOwnProperty.call(emp, k)) o[k] = emp[k];
  }
  if (
    (o[PAYROLL_EMP.STT] == null || o[PAYROLL_EMP.STT] === "") &&
    o.sttThoiVu != null &&
    o.sttThoiVu !== ""
  ) {
    o[PAYROLL_EMP.STT] = o.sttThoiVu;
  }
  return o;
}

/** Hồ sơ NV ổn định trên lưới tháng — không gộp giờ vào/ra / phép từ ngày khác. */
const PAYROLL_MONTH_REP_PROFILE_KEYS = [
  PAYROLL_EMP.STT,
  "sttThoiVu",
  PAYROLL_EMP.MNV,
  PAYROLL_EMP.MVT,
  PAYROLL_EMP.EMPLOYEE_NAME,
  PAYROLL_EMP.GENDER,
  PAYROLL_EMP.DEPT_CODE,
  PAYROLL_EMP.DEPARTMENT,
  PAYROLL_EMP.JOIN_DATE,
  PAYROLL_EMP.CONTRACT_DATE,
];

const PAYROLL_MONTH_EMPTY_DAY_ATTENDANCE = {
  [PAYROLL_EMP.TIME_IN]: "",
  [PAYROLL_EMP.LEAVE_TYPE]: "",
  [PAYROLL_EMP.TIME_OUT]: "",
  [PAYROLL_EMP.LUNCH_OT_HOURS]: "",
  [PAYROLL_EMP.DRIVER_OT_MINUTES]: "",
  [PAYROLL_EMP.DRIVER_NIGHT_OT_MINUTES]: "",
  [PAYROLL_EMP.SHIFT]: "",
  [PAYROLL_EMP.COMP_LEAVE_ALLOWED]: "",
  boPhanChuaDung: "",
  includeTapVuInWorkingHours: "",
  includeThaiSanInWorkingHours: "",
  includeTaiXeInWorkingHours: "",
  includeTaiXeTongInWorkingHours: "",
  includeTsNvInWorkingHours: "",
};

/** Chỉ trường hồ sơ — dùng khi thêm điểm danh ngày mới từ lưới tháng. */
export function pickPayrollMonthRepProfileFields(rep) {
  if (!rep || typeof rep !== "object") return {};
  const o = {};
  for (const k of PAYROLL_MONTH_REP_PROFILE_KEYS) {
    const v = rep[k];
    if (v != null && String(v).trim() !== "") o[k] = v;
  }
  if (rep.monthEmployeeKey) o.monthEmployeeKey = rep.monthEmployeeKey;
  return o;
}

/**
 * Bản ghi mở form điểm danh khi bấm ô ngày — khớp dữ liệu ngày đang bấm (không lẫn ngày khác trong tháng).
 * - `rowId`: `monthEmployeeKey` hoặc Firebase id
 * - `rep`: hồ sơ gộp cả tháng (chỉ dùng trường profile)
 * - `dayEmp`: dòng slim của ngày (null = thêm mới)
 * @param {{
 *   chunk: { baseEmployees?: object[], earlyOtPaperworkById?: Record<string, boolean>, lateOtExcludedById?: Record<string, boolean>, nightOtPaperworkById?: Record<string, boolean> },
 *   rowId: string,
 *   rep: any,
 *   dayEmp: any,
 * }} params
 */
export function buildPayrollMonthDayCellFormRecord({
  chunk,
  rowId,
  rep,
  dayEmp,
}) {
  const profile = pickPayrollMonthRepProfileFields(rep);
  if (!dayEmp?.id) {
    return {
      ...PAYROLL_MONTH_EMPTY_DAY_ATTENDANCE,
      ...profile,
      id: "",
    };
  }
  const attendanceKey = dayEmp.id;
  const baseEmployees = buildBaseEmployeesForDay(chunk);
  const baseEmp = baseEmployees.find((e) => e.id === attendanceKey) ?? dayEmp;
  return {
    ...profile,
    ...baseEmp,
    id: attendanceKey,
    monthEmployeeKey: dayEmp.monthEmployeeKey || rowId,
    [PAYROLL_EMP.PAYROLL_EARLY_OT_PAPERWORK]:
      resolveEffectivePayrollEarlyOtPaperwork(
        baseEmp,
        chunk?.earlyOtPaperworkById?.[attendanceKey],
      ),
    [PAYROLL_EMP.PAYROLL_LATE_OT_EXCLUDED]:
      chunk?.lateOtExcludedById?.[attendanceKey],
    [PAYROLL_EMP.PAYROLL_NIGHT_OT_PAPERWORK]:
      resolveEffectivePayrollNightOtPaperwork(
        baseEmp,
        chunk?.nightOtPaperworkById?.[attendanceKey],
      ),
  };
}

/**
 * Chuẩn hóa node `attendance/{ngày}` giống bảng lương (`PayrollSalaryCalculator` + `AttendanceTableRow` payroll).
 *
 * - `baseEmployees`: merge + sanitize — dùng state / form / xuất Excel (kèm `earlyOtPaperworkById` trong ctx).
 * - `payrollEmployees`: mỗi dòng có `payrollEarlyOtPaperwork` như `employeesForPayroll` trên màn lương.
 */
export function parsePayrollDayFromAttendanceRaw(
  raw,
  prevBaseEmployees = [],
  prevPayrollEmployees = [],
  options = {},
) {
  if (raw == null || typeof raw !== "object") {
    return {
      baseEmployees: [],
      payrollEmployees: [],
      isOffDay: false,
      isHolidayDay: false,
      isCompensatoryDay: false,
      isPayrollOffLikeDay: false,
      earlyOtPaperworkById: {},
      lateOtExcludedById: {},
      nightOtPaperworkById: {},
    };
  }
  const isOffDay = getIsOffDayFromRaw(raw);
  const isHolidayDay = getIsHolidayDayFromRaw(raw);
  const isCompensatoryDay = getIsCompensatoryDayFromRaw(raw);
  const seasonal =
    options.seasonal === true ||
    isSeasonalAttendanceRoot(options.attendanceRootPath);
  const baseEmployees = sortPayrollEmployeesStable(
    reconcileAttendanceDayRowsFromRaw(prevBaseEmployees, raw, { seasonal }),
  );
  const earlyOtPaperworkById = sanitizeEarlyOtPaperworkById(
    getEarlyOtPaperworkFromRaw(raw),
    baseEmployees,
  );
  const lateOtExcludedById = getLateOtPaperworkFromRaw(raw);
  const nightOtPaperworkById = sanitizeNightOtPaperworkById(
    getNightOtPaperworkFromRaw(raw),
    baseEmployees,
  );
  const payrollEmployees = reconcilePayrollEmployeesFromBase(
    prevPayrollEmployees,
    baseEmployees,
    earlyOtPaperworkById,
    lateOtExcludedById,
    nightOtPaperworkById,
  );
  return {
    baseEmployees,
    payrollEmployees,
    isOffDay,
    isHolidayDay,
    isCompensatoryDay,
    isPayrollOffLikeDay: isOffDay || isHolidayDay || isCompensatoryDay,
    earlyOtPaperworkById,
    lateOtExcludedById,
    nightOtPaperworkById,
  };
}

/** Tránh setState map meta khi nội dung không đổi. */
export { shallowStringRecordEqual };

/**
 * Full record cho form / Excel — lazy từ `_rawCache` trên chunk ngày.
 */
export function buildBaseEmployeesForDay(chunk) {
  if (!chunk) return [];
  if (Array.isArray(chunk._baseEmployeesCache)) {
    return chunk._baseEmployeesCache;
  }
  if (Array.isArray(chunk.baseEmployees)) {
    chunk._baseEmployeesCache = chunk.baseEmployees;
    return chunk._baseEmployeesCache;
  }
  if (chunk._rawCache == null) return [];
  const parsed = parsePayrollDayFromAttendanceRaw(chunk._rawCache);
  chunk._baseEmployeesCache = parsed.baseEmployees;
  return chunk._baseEmployeesCache;
}

/**
 * Ghép node NV vừa lưu vào `_rawCache` ngày — tránh get() lại cả ngày sau sửa 1 ô.
 * @returns {object | null} raw Firebase day object hoặc null nếu không đủ dữ liệu
 */
export function patchPayrollMonthDayRawInMemory(
  existingChunk,
  firebaseKey,
  persistedNode,
) {
  const key = String(firebaseKey ?? "").trim();
  if (!existingChunk || !key || persistedNode == null) return null;

  const prevRaw = existingChunk._rawCache;
  if (prevRaw && typeof prevRaw === "object") {
    return { ...prevRaw, [key]: persistedNode };
  }

  const raw = {};
  for (const emp of buildBaseEmployeesForDay(existingChunk)) {
    const empKey = String(emp?.id ?? "").trim();
    if (!empKey || empKey === "_meta") continue;
    const {
      monthEmployeeKey,
      payrollEarlyOtPaperwork,
      payrollLateOtExcluded,
      payrollNightOtPaperwork,
      ...rest
    } = emp;
    raw[empKey] = rest;
  }
  raw[key] = persistedNode;

  if (
    existingChunk.isOffDay ||
    existingChunk.isHolidayDay ||
    existingChunk.isCompensatoryDay
  ) {
    raw._meta = {
      ...(typeof raw._meta === "object" && raw._meta ? raw._meta : {}),
      isOffDay: Boolean(existingChunk.isOffDay),
      isHolidayDay: Boolean(existingChunk.isHolidayDay),
      isCompensatoryDay: Boolean(existingChunk.isCompensatoryDay),
    };
  }

  return raw;
}

function buildPayrollMonthChunkSkeleton({
  dateKey,
  status,
  errorMessage = null,
  slimEmployees = [],
  parsed,
  raw = null,
}) {
  return {
    dateKey,
    status,
    errorMessage,
    employees: slimEmployees,
    byId: new Map(slimEmployees.map((e) => [e.id, e])),
    byMonthEmployeeKey: buildPayrollMonthByMonthEmployeeKeyMap(slimEmployees),
    rowLookup: buildPayrollMonthChunkRowLookupForRaw(slimEmployees),
    isOffDay: parsed?.isOffDay ?? false,
    isHolidayDay: parsed?.isHolidayDay ?? false,
    isCompensatoryDay: parsed?.isCompensatoryDay ?? false,
    isPayrollOffLikeDay: parsed?.isPayrollOffLikeDay ?? false,
    earlyOtPaperworkById: parsed?.earlyOtPaperworkById ?? {},
    lateOtExcludedById: parsed?.lateOtExcludedById ?? {},
    nightOtPaperworkById: parsed?.nightOtPaperworkById ?? {},
    _rawCache: raw,
  };
}

function buildEmptyPayrollMonthDayChunk(dateKey, parsedOverrides = null) {
  const parsed = parsedOverrides ?? parsePayrollDayFromAttendanceRaw(null);
  return buildPayrollMonthChunkSkeleton({
    dateKey,
    status: "empty",
    parsed,
    raw: null,
  });
}

export function buildErrorPayrollMonthDayChunk(dateKey, err) {
  return buildPayrollMonthChunkSkeleton({
    dateKey,
    status: "error",
    errorMessage: err?.message ?? String(err ?? "unknown"),
    parsed: parsePayrollDayFromAttendanceRaw(null),
    raw: null,
  });
}

/**
 * Một ngày trong lưới tháng: dòng đã gắn `payrollEarlyOtPaperwork` + map theo id.
 * @returns {null | {
 *   dateKey: string,
 *   status: "ok" | "empty" | "error",
 *   employees: object[],
 *   byId: Map<string, object>,
 *   byMonthEmployeeKey: Map<string, object>,
 *   isOffDay: boolean,
 *   isHolidayDay: boolean,
 *   isCompensatoryDay: boolean,
 *   isPayrollOffLikeDay: boolean,
 *   earlyOtPaperworkById: Record<string, boolean>,
 *   lateOtExcludedById: Record<string, boolean>,
 * }}
 */
export function buildPayrollMonthDayChunkFromRaw(raw, dateKey, options = {}) {
  const parsed = parsePayrollDayFromAttendanceRaw(raw, [], [], options);
  const slimEmployees = parsed.payrollEmployees.map((e) =>
    slimPayrollMonthEmployeeRecord(e),
  );
  /** `_meta` off / lễ / nghỉ bù — chunk để đổi màu cột và tính Số ngày công. */
  const hasMetaCalendarFlags =
    parsed.isOffDay || parsed.isHolidayDay || parsed.isCompensatoryDay;
  if (!slimEmployees.length && !hasMetaCalendarFlags) {
    return buildEmptyPayrollMonthDayChunk(dateKey, parsed);
  }
  return buildPayrollMonthChunkSkeleton({
    dateKey,
    status: "ok",
    slimEmployees,
    parsed,
    raw: raw ?? null,
  });
}
