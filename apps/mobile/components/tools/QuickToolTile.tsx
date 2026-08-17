import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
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
      style={({ pressed }) => [styles.toolTileWrap, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${tool.label}. ${tool.description}`}
    >
      <LinearGradient
        colors={[tool.tint, "#FFFFFF"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.toolTile, { borderColor: `${tool.iconColor}40` }]}
      >
        <View style={styles.toolIconWrap}>
          <LinearGradient
            colors={[tool.iconColor, tool.iconColor]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.toolIconBg}
          >
            <Ionicons name={tool.icon} size={22} color={colors.surface} />
          </LinearGradient>
          {tool.badge != null ? (
            <View style={styles.toolBadge}>
              <Text style={styles.toolBadgeText}>{tool.badge}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.toolLabel}>{tool.label}</Text>
        <Text style={styles.toolDescription}>{tool.description}</Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  toolTileWrap: {
    width: "47.8%",
  },
  toolTile: {
    borderRadius: radii.input,
    padding: 14,
    alignItems: "flex-start",
    gap: 6,
    borderWidth: 1,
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
    ...shadows.badge,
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
