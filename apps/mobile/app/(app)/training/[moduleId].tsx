import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "../../../components/ScreenHeader";
import {
  getTrainingModule,
  TRAINING_CATEGORY_LABELS,
} from "../../../constants/stewardTraining";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";

export default function StewardTrainingModuleScreen() {
  const { moduleId } = useLocalSearchParams<{ moduleId: string }>();
  const module = useMemo(
    () => (typeof moduleId === "string" ? getTrainingModule(moduleId) : undefined),
    [moduleId],
  );
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  if (!module) {
    return (
      <View style={styles.root}>
        <ScreenHeader
          title="Module not found"
          showBrand={false}
          showNotifications={false}
          showProfile={false}
          showBack
        />
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Training module unavailable</Text>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backBtnText}>Go back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const doneCount = module.checklist.filter((item) => checked[item.id]).length;
  const allDone = doneCount === module.checklist.length;

  function toggle(id: string) {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={module.title}
        subtitle={`${TRAINING_CATEGORY_LABELS[module.category]} · ${module.durationMin} min`}
        showBrand={false}
        showNotifications={false}
        showProfile={false}
        showBack
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.hero, { backgroundColor: module.tint }]}>
          <View style={styles.heroIcon}>
            <Ionicons name={module.icon} size={24} color={module.iconColor} />
          </View>
          <Text style={styles.heroSummary}>{module.summary}</Text>
          <Text style={styles.progress}>
            Checklist progress · {doneCount}/{module.checklist.length}
            {allDone ? " · complete" : ""}
          </Text>
        </View>

        <Text style={styles.section}>Objectives</Text>
        {module.objectives.map((objective) => (
          <View key={objective} style={styles.objectiveRow}>
            <Ionicons name="checkmark-circle-outline" size={16} color={colors.primary} />
            <Text style={styles.objectiveText}>{objective}</Text>
          </View>
        ))}

        <Text style={styles.section}>Guided checklist</Text>
        {module.checklist.map((item) => {
          const isChecked = Boolean(checked[item.id]);
          return (
            <Pressable
              key={item.id}
              style={[styles.checkCard, isChecked && styles.checkCardDone]}
              onPress={() => toggle(item.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isChecked }}
            >
              <Ionicons
                name={isChecked ? "checkbox" : "square-outline"}
                size={22}
                color={isChecked ? colors.healthy : colors.sage}
              />
              <View style={styles.checkBody}>
                <Text style={styles.checkLabel}>{item.label}</Text>
                <Text style={styles.checkDetail}>{item.detail}</Text>
              </View>
            </Pressable>
          );
        })}

        <Text style={styles.section}>Photo capture tips</Text>
        {module.photoTips.map((tip) => (
          <View key={tip} style={styles.tipRow}>
            <Ionicons name="camera-outline" size={16} color={colors.primaryLight} />
            <Text style={styles.tipText}>{tip}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.screenPaddingBottom + 24,
    gap: 10,
  },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: colors.text },
  backBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtnText: { color: colors.surface, fontWeight: "700" },
  hero: {
    borderRadius: radii.card,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  heroSummary: { fontSize: 14, color: colors.text, lineHeight: 20, fontWeight: "600" },
  progress: { fontSize: 12, fontWeight: "700", color: colors.primaryDark },
  section: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: 0.2,
  },
  objectiveRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  objectiveText: { flex: 1, fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  checkCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  checkCardDone: {
    backgroundColor: "#F3FAF6",
    borderColor: "rgba(183, 228, 199, 0.6)",
  },
  checkBody: { flex: 1, gap: 3 },
  checkLabel: { fontSize: 14, fontWeight: "700", color: colors.text },
  checkDetail: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  tipRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  tipText: { flex: 1, fontSize: 12, color: colors.textMuted, lineHeight: 17 },
});
