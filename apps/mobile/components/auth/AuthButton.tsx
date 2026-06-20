import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { shadows } from "../../constants/shadows";
import { colors, radii } from "../../constants/theme";
import { authTheme } from "./authTheme";

interface AuthButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  variant?: "primary" | "outline" | "soft";
  leftIcon?: keyof typeof Ionicons.glyphMap;
  leftIconColor?: string;
}

export function AuthButton({
  label,
  onPress,
  loading,
  variant = "primary",
  leftIcon,
  leftIconColor,
}: AuthButtonProps) {
  const isPrimary = variant === "primary";
  const isSoft = variant === "soft";

  const content = loading ? (
    <ActivityIndicator color={isPrimary ? "#fff" : colors.primary} />
  ) : (
    <>
      {leftIcon ? <Ionicons name={leftIcon} size={18} color={leftIconColor ?? colors.text} /> : null}
      <Text style={[styles.text, isPrimary ? styles.textPrimary : styles.textOutline]}>{label}</Text>
      {isPrimary ? <Ionicons name="arrow-forward" size={18} color="#fff" /> : null}
    </>
  );

  if (isPrimary) {
    return (
      <Pressable onPress={onPress} disabled={loading} style={({ pressed }) => [pressed && styles.pressed]}>
        <LinearGradient
          colors={[...authTheme.buttonPrimary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.button, styles.primary]}
        >
          {content}
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        isSoft ? styles.soft : styles.outline,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      disabled={loading}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: radii.button,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  primary: {
    marginTop: 8,
    ...shadows.button,
  },
  outline: {
    backgroundColor: authTheme.buttonOutlineBg,
    borderWidth: 1.5,
    borderColor: authTheme.buttonOutlineBorder,
    marginTop: 12,
  },
  soft: {
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.sage,
    marginTop: 12,
  },
  pressed: { opacity: 0.92, transform: [{ scale: 0.985 }] },
  text: { fontSize: 16, fontWeight: "700" },
  textPrimary: { color: "#fff" },
  textOutline: { color: colors.primaryDark },
});
