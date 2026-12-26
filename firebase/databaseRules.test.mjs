import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ANNUAL_LEAVE_HR_FIELDS,
  buildDatabaseRules,
  serializeDatabaseRules,
} from "./databaseRules.mjs";

/** Chuỗi RTDB: `replace` thay MỌI lần xuất hiện. */
class RString extends String {
  toLowerCase() {
    return new RString(super.toLowerCase());
  }
  replace(a, b) {
    return new RString(this.replaceAll(a, b));
  }
}

function evalRule(expr, { email, vars = {} } = {}) {
  const auth = email === undefined ? null : { token: { email: email === null ? null : new RString(email) } };
  const root = { child: () => ({ child: () => ({ child: () => ({ val: () => null }) }) }) };
  const names = Object.keys(vars);
  // RString là object: RTDB so sánh chuỗi theo giá trị, nên đổi `===` thành `==` khi chạy bằng JS.
  const body = expr.replaceAll("===", "==");
  return Boolean(new Function("auth", "root", ...names, `return (${body});`)(auth, root, ...Object.values(vars)));
}

describe("firebase/databaseRules.mjs", () => {
  it("database.rules.json đã được sinh lại từ nguồn (chạy `npm run rules:build`)", () => {
    const onDisk = readFileSync(new URL("./database.rules.json", import.meta.url), "utf8");
    expect(onDisk).toBe(serializeDatabaseRules());
  });

  it("gốc database đóng; nhánh không khai báo thì không ai đọc/ghi được", () => {
    const { rules } = buildDatabaseRules();
    expect(rules[".read"]).toBe(false);
    expect(rules[".write"]).toBe(false);
    expect(rules.koreanAttendance).toBeUndefined();
  });

  it("userPreferences: chỉ chủ nhánh đọc/ghi", () => {
    const rule = buildDatabaseRules().rules.userPreferences.$userKey[".write"];
    const vars = { $userKey: "nguyen_van_a@pavonine_net" };
    expect(evalRule(rule, { email: "Nguyen.Van.A@pavonine.net", vars })).toBe(true);
    expect(evalRule(rule, { email: "other@pavonine.net", vars })).toBe(false);
    expect(evalRule(rule, { vars })).toBe(false);
  });
});

/** Snapshot giả lập RTDB: child / val / exists. */
class Snap {
  constructor(value) {
    this.value = value === undefined ? null : value;
  }
  child(key) {
    const v = this.value && typeof this.value === "object" ? this.value[String(key)] : null;
    return new Snap(v);
  }
  val() {
    // Chuỗi thường để `==` so theo giá trị (RString là object). Test không dùng bộ phận có nhiều dấu chấm.
    return this.value;
  }
  exists() {
    return this.value !== null;
  }
}

/** Chạy rule có root / data / newData / biến $... — giống RTDB đủ cho test. */
function runRule(expr, { email, rootData = {}, data, newData, vars = {} }) {
  const auth = email ? { token: { email: new RString(email) } } : null;
  const names = Object.keys(vars);
  const body = expr.replaceAll("===", "==");
  try {
    return Boolean(
      new Function("auth", "root", "data", "newData", ...names, `return (${body});`)(
        auth,
        new Snap(rootData),
        new Snap(data),
        new Snap(newData),
        ...Object.values(vars).map((v) => new RString(v)),
      ),
    );
  } catch {
    return false; // RTDB: lỗi biểu thức (vd. thiếu boPhan) → từ chối
  }
}

describe("Manager chỉ sửa nhân viên bộ phận mình", () => {
  const { rules } = buildDatabaseRules();
  const empRule = rules.attendance.$dateKey.$empKey[".write"];
  const otRule = rules.attendance.$dateKey._meta.earlyOtPaperwork.$empId[".write"];
  const rootData = {
    userRoleIndex: {
      "lead@pavonine,net": { role: "manager", departments: { mc: true } },
      "staff@pavonine,net": { role: "staff" },
    },
    attendance: {
      "2026-12-01": {
        emp_1: { boPhan: "MC" },
        emp_2: { boPhan: "QC" },
      },
    },
  };
  const lead = { email: "Lead@pavonine.net", rootData };

  it("sửa / thêm NV bộ phận mình: được", () => {
    expect(runRule(empRule, { ...lead, data: { boPhan: "MC" }, newData: { boPhan: "MC", gioVao: "07:00" } })).toBe(true);
    expect(runRule(empRule, { ...lead, data: null, newData: { boPhan: "mc" } })).toBe(true);
  });

  it("NV bộ phận khác, chuyển NV sang bộ phận khác, xoá NV, thiếu boPhan: bị chặn", () => {
    expect(runRule(empRule, { ...lead, data: { boPhan: "QC" }, newData: { boPhan: "QC" } })).toBe(false);
    expect(runRule(empRule, { ...lead, data: { boPhan: "QC" }, newData: { boPhan: "MC" } })).toBe(false);
    expect(runRule(empRule, { ...lead, data: { boPhan: "MC" }, newData: { boPhan: "QC" } })).toBe(false);
    expect(runRule(empRule, { ...lead, data: { boPhan: "MC" }, newData: null })).toBe(false);
    expect(runRule(empRule, { ...lead, data: null, newData: { gioVao: "07:00" } })).toBe(false);
  });

  it("Staff / chưa đăng nhập: bị chặn", () => {
    const newData = { boPhan: "MC" };
    expect(runRule(empRule, { email: "staff@pavonine.net", rootData, data: null, newData })).toBe(false);
    expect(runRule(empRule, { rootData, data: null, newData })).toBe(false);
  });

  it("xác nhận tăng ca: chỉ NV bộ phận mình", () => {
    const at = (empId) => ({ ...lead, newData: true, vars: { $dateKey: "2026-12-01", $empId: empId } });
    expect(runRule(otRule, at("emp_1"))).toBe(true);
    expect(runRule(otRule, at("emp_2"))).toBe(false);
    expect(runRule(otRule, at("emp_missing"))).toBe(false);
  });

  it("phép năm: Manager không đổi trường HR nhập, không tạo / xoá bản ghi", () => {
    const rule = rules.annualLeave.$year.$empKey[".write"];
    const base = { fullName: "A", hrAnnualLeaveUsed: 2, balance: 10, attendanceAnnualLeaveUsed: 1 };
    expect(runRule(rule, { ...lead, data: base, newData: { ...base, balance: 9, attendanceAnnualLeaveUsed: 2 } })).toBe(true);
    for (const field of ANNUAL_LEAVE_HR_FIELDS) {
      expect(runRule(rule, { ...lead, data: base, newData: { ...base, [field]: "changed" } }), field).toBe(false);
    }
    expect(runRule(rule, { ...lead, data: null, newData: base })).toBe(false);
    expect(runRule(rule, { ...lead, data: base, newData: null })).toBe(false);
  });
});
