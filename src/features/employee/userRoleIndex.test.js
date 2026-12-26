import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ADMIN_OR_HR_EMAILS } from "@/config/authRoles";
import {
  buildUserRoleIndex,
  diffUserRoleIndex,
  userRoleIndexKey,
} from "./userRoleIndex";

const RULES = JSON.parse(
  readFileSync(new URL("../../../firebase/database.rules.json", import.meta.url), "utf8"),
).rules;

describe("userRoleIndexKey", () => {
  it("chữ thường, bỏ khoảng trắng, đổi mọi dấu chấm thành phẩy", () => {
    expect(userRoleIndexKey("  Nguyen.Van.A@Pavonine.NET ")).toBe("nguyen,van,a@pavonine,net");
  });
  it("rỗng hoặc ký tự cấm → null", () => {
    expect(userRoleIndexKey("")).toBeNull();
    expect(userRoleIndexKey(null)).toBeNull();
    expect(userRoleIndexKey("a#b@x.com")).toBeNull();
  });
});

describe("buildUserRoleIndex / diffUserRoleIndex", () => {
  const data = {
    "1": { email: "boss@x.com", role: "admin" },
    "2": { email: "lead@x.com", departments: ["MC", " Assy.Komsa "] },
    "3": { email: "staff@x.com" },
    "4": { email: "LEAD@x.com", role: "staff" },
    "5": { email: "" },
  };

  it("suy vai trò như app (role rõ / có bộ phận → manager / còn lại staff), trùng email lấy cái đầu", () => {
    expect(buildUserRoleIndex(data)).toEqual({
      "boss@x,com": { role: "admin" },
      "lead@x,com": { role: "manager", departments: { mc: true, "assy,komsa": true } },
      "staff@x,com": { role: "staff" },
    });
    expect(buildUserRoleIndex(null)).toEqual({});
  });

  it("diff chỉ ghi phần lệch, xoá khoá thừa", () => {
    const expected = buildUserRoleIndex(data);
    const current = {
      "boss@x,com": { role: "admin" },
      "lead@x,com": { role: "staff" },
      "gone@x,com": { role: "manager" },
    };
    expect(diffUserRoleIndex(current, expected)).toEqual({
      "userRoleIndex/lead@x,com": { role: "manager", departments: { mc: true, "assy,komsa": true } },
      "userRoleIndex/staff@x,com": { role: "staff" },
      "userRoleIndex/gone@x,com": null,
    });
    expect(diffUserRoleIndex(expected, expected)).toEqual({});
    // Đổi bộ phận (cùng vai trò) cũng phải ghi lại.
    const moved = { ...expected, "lead@x,com": { role: "manager", departments: { qc: true } } };
    expect(Object.keys(diffUserRoleIndex(moved, expected))).toEqual(["userRoleIndex/lead@x,com"]);
  });
});

/**
 * Chạy biểu thức rules bằng JS. Chuỗi RTDB: `replace` thay MỌI lần xuất hiện — mô phỏng bằng RString.
 */
class RString extends String {
  toLowerCase() {
    return new RString(super.toLowerCase());
  }
  replace(a, b) {
    return new RString(this.replaceAll(a, b));
  }
}

function evalRule(expr, { email, index = {} } = {}) {
  const auth = email === undefined ? null : { token: { email: email === null ? null : new RString(email) } };
  const root = {
    child: (k1) => ({
      child: (k2) => ({
        child: (k3) => ({ val: () => index?.[String(k2)]?.[k3] ?? null }),
      }),
      k1,
    }),
  };
  return Boolean(new Function("auth", "root", `return (${expr});`)(auth, root));
}

describe("firebase/database.rules.json", () => {
  const editorWrite = RULES.annualLeaveDailySync[".write"];
  const adminWrite = RULES.userDepartments[".write"];

  it("email Admin/HR cứng khớp ADMIN_OR_HR_EMAILS trong app", () => {
    for (const email of ADMIN_OR_HR_EMAILS) {
      expect(adminWrite).toContain(`== '${email.toLowerCase()}'`);
    }
    const inRules = [...adminWrite.matchAll(/toLowerCase\(\) == '([^']+)'/g)].map((m) => m[1]);
    expect(inRules.sort()).toEqual(ADMIN_OR_HR_EMAILS.map((e) => e.toLowerCase()).sort());
  });

  it("không ai đọc / ghi được khi chưa đăng nhập", () => {
    for (const [root, rule] of Object.entries(RULES)) {
      for (const key of [".read", ".write"]) {
        if (rule[key]) expect(evalRule(rule[key]), `${root} ${key}`).toBe(false);
      }
    }
  });

  it("ghi khoá đồng bộ phép năm: Admin/HR/Manager được, Staff / chưa gán thì không", () => {
    const index = {
      "boss@pavonine,net": { role: "admin" },
      "nguyen,van,a@pavonine,net": { role: "manager" },
      "s@pavonine,net": { role: "staff" },
    };
    expect(evalRule(editorWrite, { email: "Admin@Gmail.com", index })).toBe(true);
    expect(evalRule(editorWrite, { email: "boss@pavonine.net", index })).toBe(true);
    expect(evalRule(editorWrite, { email: "Nguyen.Van.A@pavonine.net", index })).toBe(true);
    expect(evalRule(editorWrite, { email: "s@pavonine.net", index })).toBe(false);
    expect(evalRule(editorWrite, { email: "stranger@gmail.com", index })).toBe(false);
    expect(evalRule(editorWrite, { email: null, index })).toBe(false);
  });

  it("ghi phân quyền: chỉ Admin/HR, Manager thì không", () => {
    const index = { "m@x,com": { role: "manager" }, "h@x,com": { role: "hr" } };
    expect(evalRule(adminWrite, { email: "hr@pavonine.net", index })).toBe(true);
    expect(evalRule(adminWrite, { email: "h@x.com", index })).toBe(true);
    expect(evalRule(adminWrite, { email: "m@x.com", index })).toBe(false);
  });

  it("biểu thức khoá trong rules khớp userRoleIndexKey", () => {
    expect(editorWrite).toContain("auth.token.email.toLowerCase().replace('.', ',')");
    const email = "A.B.C@d.e";
    const viaRule = new RString(email).toLowerCase().replace(".", ",").toString();
    expect(viaRule).toBe(userRoleIndexKey(email));
  });
});
