import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import UnifiedModal from "./UnifiedModal";
import { Input } from "./Input";
import { labelClass } from "./uiClasses";
import { settleConfirmDialog, subscribeConfirmDialog } from "./confirmDialog";
import { LuCheck, LuTrash2 } from "react-icons/lu";

/** Vẽ hộp xác nhận của `confirmDialog()`. Gắn đúng một lần (main.jsx). */
export default function ConfirmDialogHost() {
  const { t } = useTranslation();
  const [state, setState] = useState(null);
  const [typed, setTyped] = useState("");
  const inputId = useId();

  useEffect(() => subscribeConfirmDialog(setState), []);
  useEffect(() => setTyped(""), [state?.id]);

  if (!state) return null;

  const danger = (state.tone ?? "danger") === "danger";
  const needsText = Boolean(state.requireText);
  const canConfirm = !needsText || typed.trim() === state.requireText;
  const close = (value) => settleConfirmDialog(state.id, value);

  return (
    <UnifiedModal
      isOpen
      size="sm"
      zIndex="var(--z-confirm, 1300)"
      variant={danger ? "danger" : "info"}
      title={state.title ?? t("confirmDialog.title", "Xác nhận")}
      message={state.message}
      onClose={() => close(false)}
      actions={[
        {
          label: state.cancelLabel ?? t("common.cancel", "Hủy"),
          onClick: () => close(false),
        },
        {
          label:
            state.confirmLabel ??
            (danger
              ? t("common.delete", "Xóa")
              : t("confirmDialog.ok", "Đồng ý")),
          variant: "primary",
          icon: danger ? LuTrash2 : LuCheck,
          disabled: !canConfirm,
          onClick: () => close(true),
        },
      ]}
    >
      {needsText ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canConfirm) close(true);
          }}
        >
          <label htmlFor={inputId} className={labelClass}>
            {state.requireTextLabel ??
              t("confirmDialog.typeToConfirm", {
                defaultValue: "Nhập {{text}} để xác nhận",
                text: state.requireText,
              })}
          </label>
          <Input
            id={inputId}
            autoFocus
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </form>
      ) : null}
    </UnifiedModal>
  );
}
