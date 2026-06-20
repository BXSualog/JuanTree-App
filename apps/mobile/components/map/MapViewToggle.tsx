import { Pressable, StyleSheet, Text, View } from "react-native";
import { shadows } from "../../constants/shadows";
import { colors } from "../../constants/theme";
import type { MapViewMode } from "./types";

interface MapViewToggleProps {
  value: MapViewMode;
  onChange: (mode: MapViewMode) => void;
}

export function MapViewToggle({ value, onChange }: MapViewToggleProps) {
  return (
    <View style={styles.wrap}>
      <Pressable
        style={[styles.chip, value === "tree" && styles.chipActive]}
        onPress={() => onChange("tree")}
      >
        <Text style={[styles.chipText, value === "tree" && styles.chipTextActive]}>Individual</Text>
      </Pressable>
      <Pressable
        style={[styles.chip, value === "area" && styles.chipActive]}
        onPress={() => onChange("area")}
      >
        <Text style={[styles.chipText, value === "area" && styles.chipTextActive]}>Per area</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    gap: 8,
    zIndex: 10,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: colors.surface,
    ...shadows.badge,
  },
  chipActive: {
    backgroundColor: colors.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
  },
  chipTextActive: {
    color: "#fff",
  },
});
