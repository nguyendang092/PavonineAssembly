import { describe, expect, it } from "vitest";
import {
  badgeClass,
  buttonClass,
  cx,
  iconButtonClass,
  inputClass,
  textareaClass,
} from "./uiClasses";

describe("uiClasses", () => {
  it("cx bỏ giá trị rỗng", () => {
    expect(cx("a", false, null, "", "b")).toBe("a b");
  });

  it("buttonClass: mặc định là nút phụ cao 40px", () => {
    const c = buttonClass();
    expect(c).toContain("h-10");
    expect(c).toContain("border-slate-300");
    expect(c).not.toContain("from-brand-500");
  });

  it("buttonClass: primary / sm / block / class thêm", () => {
    const c = buttonClass({
      variant: "primary",
      size: "sm",
      block: true,
      className: "x-extra",
    });
    expect(c).toContain("from-brand-500");
    expect(c).toContain("h-8");
    expect(c).toContain("w-full");
    expect(c).toContain("x-extra");
  });

  it("buttonClass: variant lạ rơi về nút phụ", () => {
    expect(buttonClass({ variant: "rainbow" })).toContain("border-slate-300");
  });

  it("iconButtonClass: 32px mặc định, tone danger đổi màu rê chuột", () => {
    expect(iconButtonClass()).toContain("h-8 w-8");
    expect(iconButtonClass({ tone: "danger" })).toContain("hover:text-red-600");
  });

  it("textareaClass không cố định chiều cao 40px", () => {
    expect(inputClass).toContain("h-10");
    expect(textareaClass).not.toContain("h-10");
  });

  it("badgeClass theo tone", () => {
    expect(badgeClass("success")).toContain("bg-emerald-50");
    expect(badgeClass("unknown")).toContain("bg-slate-100");
  });
});
