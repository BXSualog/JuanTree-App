import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radii } from "../constants/theme";

interface LogoutConfirmModalProps {
  visible: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function LogoutConfirmModal({
  visible,
  loading = false,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={loading ? undefined : onCancel} accessibilityLabel="Dismiss" />

        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <View style={styles.iconCircle}>
              <Ionicons name="leaf-outline" size={22} color={colors.primaryLight} />
            </View>
            <View style={styles.iconBadge}>
              <Ionicons name="log-out-outline" size={16} color="#C45C5C" />
            </View>
          </View>

          <Text style={styles.title}>Log out?</Text>
          <Text style={styles.message}>
            You'll return to the welcome screen. Sign in again anytime to keep caring for your trees.
          </Text>

          <View style={styles.actions}>
            <Pressable
              style={({ pressed }) => [styles.button, styles.cancelButton, pressed && styles.pressed]}
              onPress={onCancel}
              disabled={loading}
            >
              <Text style={styles.cancelText}>Stay signed in</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.button,
                styles.confirmButton,
                pressed && styles.pressed,
                loading && styles.confirmDisabled,
              ]}
              onPress={onConfirm}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#C45C5C" />
              ) : (
                <Text style={styles.confirmText}>Log out</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
    backgroundColor: "rgba(27, 67, 50, 0.32)",
  },
  card: {
    width: "100%",
    maxWidth: 360,
    borderRadius: radii.card,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(216, 233, 222, 0.95)",
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 22,
    shadowColor: "#1B4332",
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  iconWrap: {
    alignSelf: "center",
    marginBottom: 18,
    width: 72,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#EEF8F1",
    borderWidth: 1,
    borderColor: "#D8F3DC",
    alignItems: "center",
    justifyContent: "center",
  },
  iconBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FFF5F5",
    borderWidth: 1,
    borderColor: "#F5D5D5",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    textAlign: "center",
    fontSize: 22,
    fontWeight: "800",
    color: colors.primaryDark,
    marginBottom: 8,
  },
  message: {
    textAlign: "center",
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
    marginBottom: 22,
    paddingHorizontal: 4,
  },
  actions: {
    gap: 10,
  },
  button: {
    minHeight: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  cancelButton: {
    backgroundColor: "#F0FAF4",
    borderWidth: 1,
    borderColor: "#C7E8D4",
  },
  confirmButton: {
    backgroundColor: "#FFF5F5",
    borderWidth: 1,
    borderColor: "#F0D4D4",
  },
  confirmDisabled: {
    opacity: 0.75,
  },
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
  cancelText: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.primary,
  },
  confirmText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#C45C5C",
  },
});
