import { describe, expect, it } from "vitest";
import {
  confirmDialog,
  settleConfirmDialog,
  subscribeConfirmDialog,
} from "./confirmDialog";

function current() {
  let state = null;
  const off = subscribeConfirmDialog((s) => {
    state = s;
  });
  off();
  return state;
}

describe("confirmDialog", () => {
  it("trả true khi xác nhận, false khi huỷ", async () => {
    const p1 = confirmDialog({ message: "Xoá?" });
    const s1 = current();
    expect(s1.message).toBe("Xoá?");
    settleConfirmDialog(s1.id, true);
    await expect(p1).resolves.toBe(true);

    const p2 = confirmDialog("Chắc chưa?");
    const s2 = current();
    expect(s2.message).toBe("Chắc chưa?");
    settleConfirmDialog(s2.id, false);
    await expect(p2).resolves.toBe(false);
    expect(current()).toBeNull();
  });

  it("xếp hàng nhiều hộp, hiện lần lượt", async () => {
    const a = confirmDialog({ message: "A" });
    const b = confirmDialog({ message: "B" });
    const sa = current();
    expect(sa.message).toBe("A");
    settleConfirmDialog(sa.id, true);
    const sb = current();
    expect(sb.message).toBe("B");
    settleConfirmDialog(sb.id, false);
    await expect(a).resolves.toBe(true);
    await expect(b).resolves.toBe(false);
  });

  it("bỏ qua settle với id cũ", async () => {
    const p = confirmDialog({ message: "C" });
    const s = current();
    settleConfirmDialog(s.id + 999, true);
    expect(current().id).toBe(s.id);
    settleConfirmDialog(s.id, false);
    await expect(p).resolves.toBe(false);
  });
});
