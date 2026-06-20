import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { shadows } from "../../constants/shadows";
import { colors } from "../../constants/theme";
import type { MessageFilter } from "./types";

const BASE_FILTERS: Array<{ id: MessageFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
];

const ACTIVE_PLOTS_FILTER: { id: MessageFilter; label: string } = {
  id: "active",
  label: "Active Plots",
};

interface MessageFilterChipsProps {
  value: MessageFilter;
  onChange: (filter: MessageFilter) => void;
  showActivePlots?: boolean;
}

export function MessageFilterChips({
  value,
  onChange,
  showActivePlots = true,
}: MessageFilterChipsProps) {
  const filters = showActivePlots ? [...BASE_FILTERS, ACTIVE_PLOTS_FILTER] : BASE_FILTERS;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {filters.map((filter) => {
        const active = value === filter.id;
        return (
          <Pressable
            key={filter.id}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onChange(filter.id)}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{filter.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 8,
    paddingVertical: 4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textMuted,
  },
  chipTextActive: {
    color: "#fff",
  },
});
