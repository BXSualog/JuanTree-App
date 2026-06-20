import { router } from "expo-router";
import { useCallback, useState } from "react";
import { LogoutConfirmModal } from "../components/LogoutConfirmModal";
import { useAuth } from "../contexts/AuthContext";

export function useLogoutConfirm() {
  const { logout } = useAuth();
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  const showLogoutConfirm = useCallback(() => setVisible(true), []);
  const hideLogoutConfirm = useCallback(() => {
    if (!loading) setVisible(false);
  }, [loading]);

  const confirmLogout = useCallback(async () => {
    setLoading(true);
    try {
      await logout();
      setVisible(false);
      router.replace("/(auth)");
    } finally {
      setLoading(false);
    }
  }, [logout]);

  const logoutModal = (
    <LogoutConfirmModal
      visible={visible}
      loading={loading}
      onCancel={hideLogoutConfirm}
      onConfirm={confirmLogout}
    />
  );

  return { showLogoutConfirm, logoutModal };
}
