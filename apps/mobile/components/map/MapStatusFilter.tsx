import { Pressable, StyleSheet, Text, View } from "react-native";
import { shadows } from "../../constants/shadows";
import { colors, layout } from "../../constants/theme";
import type { TreeHealthStatus } from "./types";

export type MapStatusFilterValue = "ALL" | TreeHealthStatus;

interface MapStatusFilterProps {
  value: MapStatusFilterValue;
  onChange: (value: MapStatusFilterValue) => void;
}

const OPTIONS: { key: MapStatusFilterValue; label: string; color?: string }[] = [
  { key: "ALL", label: "All" },
  { key: "HEALTHY", label: "Healthy", color: colors.healthy },
  { key: "MONITORING", label: "Due Care", color: colors.monitoring },
  { key: "AT_RISK", label: "Intensive Care", color: colors.atRisk },
];

export function MapStatusFilter({ value, onChange }: MapStatusFilterProps) {
  return (
    <View style={styles.wrap}>
      {OPTIONS.map((opt) => {
        const active = value === opt.key;
        return (
          <Pressable
            key={opt.key}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onChange(opt.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`Show ${opt.label} trees`}
          >
            {opt.color ? <View style={[styles.dot, { backgroundColor: opt.color }]} /> : null}
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: layout.screenPaddingX,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
  },
  chipTextActive: {
    color: "#fff",
  },
});
