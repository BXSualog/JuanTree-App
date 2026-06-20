import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { FieldTool } from "../../constants/fieldTools";
import { shadows } from "../../constants/shadows";
import { colors, radii } from "../../constants/theme";

interface QuickToolTileProps {
  tool: FieldTool;
  onPress?: () => void;
}

export function QuickToolTile({ tool, onPress }: QuickToolTileProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.toolTile, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${tool.label}. ${tool.description}`}
    >
      <View style={styles.toolIconWrap}>
        <View style={[styles.toolIconBg, { backgroundColor: tool.tint }]}>
          <Ionicons name={tool.icon} size={22} color={tool.iconColor} />
        </View>
        {tool.badge != null ? (
          <View style={styles.toolBadge}>
            <Text style={styles.toolBadgeText}>{tool.badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.toolLabel}>{tool.label}</Text>
      <Text style={styles.toolDescription}>{tool.description}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  toolTile: {
    width: "47.8%",
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    alignItems: "flex-start",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 132,
    ...shadows.badge,
  },
  toolIconWrap: {
    position: "relative",
  },
  toolIconBg: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  toolBadge: {
    position: "absolute",
    top: -4,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.atRisk,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  toolBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.surface,
  },
  toolLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
    marginTop: 2,
  },
  toolDescription: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 15,
  },
});
