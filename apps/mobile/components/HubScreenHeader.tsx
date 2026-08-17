import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps, ReactNode } from "react";
import { shadows } from "../constants/shadows";
import { colors, layout, radii } from "../constants/theme";
import { useHeaderTopPadding } from "../lib/screenInsets";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export interface HubScreenHeaderProps {
  icon: IoniconName;
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightAction?: ReactNode;
}

export function HubScreenHeader({
  icon,
  title,
  subtitle,
  showBack = true,
  onBack,
  rightAction,
}: HubScreenHeaderProps) {
  const topPadding = useHeaderTopPadding();

  function handleBack() {
    if (onBack) {
      onBack();
      return;
    }
    router.back();
  }

  return (
    <View style={[styles.headerNav, { paddingTop: topPadding }]}>
      <View style={styles.headerRow}>
        {showBack ? (
          <Pressable
            onPress={handleBack}
            style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={22} color={colors.surface} />
          </Pressable>
        ) : (
          <View style={styles.headerBtnSpacer} />
        )}

        <View style={styles.headerCenter}>
          <View style={styles.headerTitleRow}>
            <Ionicons name={icon} size={18} color={colors.sage} />
            <Text style={styles.headerTitle}>{title}</Text>
          </View>
          {subtitle ? <Text style={styles.headerSub}>{subtitle}</Text> : null}
        </View>

        {rightAction ?? <View style={styles.headerBtnSpacer} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerNav: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: 14,
    borderBottomLeftRadius: radii.input,
    borderBottomRightRadius: radii.input,
    ...shadows.badge,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.surface,
    letterSpacing: 0.1,
  },
  headerSub: {
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(255,255,255,0.72)",
    textAlign: "center",
    lineHeight: 16,
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  headerBtnSpacer: {
    width: 36,
    height: 36,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
