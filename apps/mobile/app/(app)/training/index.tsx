import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "../../../components/ScreenHeader";
import {
  TRAINING_CATEGORY_LABELS,
  TRAINING_MODULES,
} from "../../../constants/stewardTraining";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";

export default function StewardTrainingLibraryScreen() {
  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Training library"
        subtitle="Guided checklists for field consistency"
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
        <Text style={styles.intro}>
          Work through inoculation technique, health scouting, and measurement
          checklists offline. Tick each step in the field before logging visits.
        </Text>

        {TRAINING_MODULES.map((module) => (
          <Pressable
            key={module.id}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            onPress={() =>
              router.push({
                pathname: "/(app)/training/[moduleId]",
                params: { moduleId: module.id },
              })
            }
            accessibilityRole="button"
            accessibilityLabel={`Open ${module.title}`}
          >
            <View style={[styles.iconWrap, { backgroundColor: module.tint }]}>
              <Ionicons name={module.icon} size={22} color={module.iconColor} />
            </View>
            <View style={styles.cardBody}>
              <Text style={styles.category}>
                {TRAINING_CATEGORY_LABELS[module.category]} · {module.durationMin} min
              </Text>
              <Text style={styles.title}>{module.title}</Text>
              <Text style={styles.summary}>{module.summary}</Text>
              <Text style={styles.meta}>
                {module.checklist.length} checklist steps · {module.photoTips.length} photo tips
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.sage} />
          </Pressable>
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
    gap: 12,
  },
  intro: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 19,
    marginBottom: 4,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: { flex: 1, gap: 3 },
  category: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.primaryLight,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  title: { fontSize: 15, fontWeight: "800", color: colors.text },
  summary: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  meta: { fontSize: 11, fontWeight: "600", color: colors.primaryDark, marginTop: 2 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.985 }] },
});
