import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { FieldTool } from "../../constants/fieldTools";
import { colors, radii } from "../../constants/theme";

interface ToolListRowProps {
  tool: FieldTool;
  onPress?: () => void;
  isLast?: boolean;
}

export function ToolListRow({ tool, onPress, isLast }: ToolListRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        !isLast && styles.rowBorder,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${tool.label}. ${tool.description}`}
    >
      <View style={[styles.iconBg, { backgroundColor: tool.tint }]}>
        <Ionicons name={tool.icon} size={20} color={tool.iconColor} />
      </View>
      <View style={styles.body}>
        <Text style={styles.label}>{tool.label}</Text>
        <Text style={styles.description} numberOfLines={2}>
          {tool.description}
        </Text>
      </View>
      {tool.badge != null && tool.badge > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{tool.badge}</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconBg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, gap: 2 },
  label: { fontSize: 14, fontWeight: "700", color: colors.text },
  description: { fontSize: 12, fontWeight: "500", color: colors.textMuted, lineHeight: 16 },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: radii.badge,
    backgroundColor: colors.atRisk,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  badgeText: { fontSize: 11, fontWeight: "800", color: colors.surface },
});
