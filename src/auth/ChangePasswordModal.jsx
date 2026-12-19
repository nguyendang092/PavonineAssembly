import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from "firebase/auth";
import { auth } from "@/services/firebase";
import { logUserAction } from "@/utils/userLog";
import { toast } from "@/components/ui/toast";
import Button from "@/components/ui/Button";
import ModalHeader from "@/components/ui/ModalHeader";
import {
  cx,
  inputClass,
  labelClass,
  modalBackdropClass,
  modalPanelClass,
} from "@/components/ui/uiClasses";
import { LuKeyRound } from "react-icons/lu";

export default function ChangePasswordModal({ onClose }) {
  const { t } = useTranslation();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.warning(t("changePassword.requireAll"));
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.warning(t("changePassword.mismatch"));
      return;
    }
    setLoading(true);
    try {
      const user = auth.currentUser;
      if (!user || !user.email)
        throw new Error(t("changePassword.userNotFound"));
      // Re-authenticate
      const credential = EmailAuthProvider.credential(
        user.email,
        currentPassword,
      );
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
      toast.success(t("changePassword.success"));
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      // Ghi log đổi mật khẩu thành công
      await logUserAction(
        user.email,
        "change_password",
        "Đổi mật khẩu thành công",
      );
    } catch (err) {
      toast.error(t("changePassword.fail"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={modalBackdropClass}
      style={{ zIndex: "var(--z-modal-backdrop, 1200)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-title"
        className={cx(modalPanelClass, "max-w-sm")}
      >
        <ModalHeader
          title={t("changePassword.title")}
          titleId="change-password-title"
          icon={LuKeyRound}
          onClose={onClose}
        />
        <form onSubmit={handleChangePassword} className="space-y-4 px-5 py-5">
          <div>
            <label className={labelClass}>
              {t("changePassword.currentPassword")}
            </label>
            <input
              type="password"
              className={inputClass}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>
          <div>
            <label className={labelClass}>
              {t("changePassword.newPassword")}
            </label>
            <input
              type="password"
              className={inputClass}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          <div>
            <label className={labelClass}>
              {t("changePassword.confirmPassword")}
            </label>
            <input
              type="password"
              className={inputClass}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>
          <Button type="submit" variant="primary" block loading={loading}>
            {loading
              ? t("changePassword.changing")
              : t("changePassword.submit")}
          </Button>
        </form>
      </div>
    </div>
  );
}
