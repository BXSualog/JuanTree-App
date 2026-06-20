import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radii } from "../constants/theme";
import {
  FIELD_SYMPTOM_OPTIONS,
  normalizeSymptoms,
  type FieldObservations,
} from "../lib/fieldObservations";

interface FieldObservationPanelProps {
  value: FieldObservations;
  onChange: (next: FieldObservations) => void;
  disabled?: boolean;
  showNotes?: boolean;
}

export function FieldObservationPanel({
  value,
  onChange,
  disabled,
  showNotes = true,
}: FieldObservationPanelProps) {
  function toggleSymptom(key: string) {
    const symptoms = normalizeSymptoms(value.symptoms);
    const next = symptoms.includes(key)
      ? symptoms.filter((s) => s !== key)
      : [...symptoms, key];
    onChange({ ...value, symptoms: next });
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="clipboard-outline" size={16} color={colors.primary} />
        <Text style={styles.title}>Field observations (optional)</Text>
      </View>
      <Text style={styles.sub}>
        Note what you see in the field — saved with this scan for timeline tracking.
      </Text>
      <View style={styles.chipRow}>
        {FIELD_SYMPTOM_OPTIONS.map((opt) => {
          const symptoms = normalizeSymptoms(value.symptoms);
          const active = symptoms.includes(opt.key);
          return (
            <Pressable
              key={opt.key}
              style={[styles.chip, active && styles.chipActive, disabled && styles.disabled]}
              onPress={() => !disabled && toggleSymptom(opt.key)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {showNotes ? (
        <TextInput
          style={[styles.input, disabled && styles.disabled]}
          value={value.notes}
          onChangeText={(notes) => onChange({ ...value, notes })}
          placeholder="Steward notes (e.g. recent rain, fertilizer applied)…"
          placeholderTextColor={colors.textMuted}
          multiline
          editable={!disabled}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
  },
  sub: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.mintSoft,
  },
  chipActive: {
    borderColor: colors.primary,
    backgroundColor: "#E6F7EF",
  },
  chipText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
  },
  chipTextActive: {
    color: colors.primaryDark,
  },
  input: {
    minHeight: 72,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.text,
    textAlignVertical: "top",
    backgroundColor: colors.background,
  },
  disabled: { opacity: 0.6 },
});
