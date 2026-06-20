import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderTopPadding } from "../../lib/screenInsets";
import type { ComponentProps } from "react";
import { shadows } from "../../constants/shadows";
import { colors, layout, radii } from "../../constants/theme";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

const BRAND_DARK = "#3D2B00";
const BRAND_ACCENT = "#F4B942";
const BRAND_LIGHT = "#FEF9E7";
const BRAND_MID = "#8B5E0A";

interface FloweringStage {
  label: string;
  desc: string;
  icon: IoniconName;
  daysRange: string;
  active?: boolean;
}

interface OilGrade {
  grade: string;
  label: string;
  description: string;
  yieldRange: string;
  valuePct: number;
  color: string;
}

const FLOWERING_STAGES: FloweringStage[] = [
  {
    label: "Vegetative",
    desc: "Leaf & shoot growth phase, no flower buds",
    icon: "leaf-outline",
    daysRange: "0–90d",
  },
  {
    label: "Bud Init.",
    desc: "Flower bud initiation triggered by temp dip",
    icon: "sunny-outline",
    daysRange: "91–110d",
  },
  {
    label: "Full Bloom",
    desc: "Peak oil content — harvest window opens",
    icon: "flower-outline",
    daysRange: "111–125d",
    active: true,
  },
  {
    label: "Post-Bloom",
    desc: "Declining oil, fruit set begins",
    icon: "leaf",
    daysRange: "126–145d",
  },
  {
    label: "Dormancy",
    desc: "Rest phase before next flowering cycle",
    icon: "moon-outline",
    daysRange: "146–180d",
  },
];

const OIL_GRADES: OilGrade[] = [
  {
    grade: "Extra",
    label: "Extra Superior",
    description:
      "Harvested within 12h of full bloom. Highest linalool & benzyl acetate. Coveted by luxury houses.",
    yieldRange: "0.8–1.2%",
    valuePct: 100,
    color: BRAND_ACCENT,
  },
  {
    grade: "I",
    label: "Grade I",
    description:
      "12–24h post-bloom harvest. Premium quality, primary commercial grade.",
    yieldRange: "1.0–1.5%",
    valuePct: 78,
    color: "#D4940A",
  },
  {
    grade: "II",
    label: "Grade II",
    description:
      "24–48h post-bloom. Good yield, slightly reduced top-note complexity.",
    yieldRange: "1.2–1.8%",
    valuePct: 55,
    color: BRAND_MID,
  },
  {
    grade: "III",
    label: "Grade III",
    description:
      "Late or over-mature harvest. High yield, flatter olfactory profile.",
    yieldRange: "1.5–2.2%",
    valuePct: 32,
    color: colors.textMuted,
  },
];

interface HarvestWindow {
  month: string;
  expected: boolean;
  bloomIntensity: number;
}

const HARVEST_CALENDAR: HarvestWindow[] = [
  { month: "Jan", expected: false, bloomIntensity: 0 },
  { month: "Feb", expected: false, bloomIntensity: 0.1 },
  { month: "Mar", expected: true, bloomIntensity: 0.6 },
  { month: "Apr", expected: true, bloomIntensity: 0.9 },
  { month: "May", expected: true, bloomIntensity: 1.0 },
  { month: "Jun", expected: true, bloomIntensity: 0.85 },
  { month: "Jul", expected: false, bloomIntensity: 0.4 },
  { month: "Aug", expected: false, bloomIntensity: 0.2 },
  { month: "Sep", expected: false, bloomIntensity: 0 },
  { month: "Oct", expected: false, bloomIntensity: 0 },
  { month: "Nov", expected: false, bloomIntensity: 0.15 },
  { month: "Dec", expected: false, bloomIntensity: 0.3 },
];

export default function YlangScreen() {
  const insets = useSafeAreaInsets();
  const topPadding = useHeaderTopPadding();
  const currentMonth = new Date().getMonth(); // 0-based

  return (
    <View style={[styles.root, { paddingTop: topPadding }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: BRAND_DARK }]}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color={colors.surface} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerEyebrow}>Cananga odorata</Text>
          <Text style={styles.headerTitle}>Ylang-ylang Module</Text>
        </View>
        <View style={styles.comingSoonBadge}>
          <Text style={styles.comingSoonText}>YEAR 2</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Coming soon banner */}
        <View style={[styles.banner, { backgroundColor: BRAND_DARK }]}>
          <View style={styles.bannerLeft}>
            <Ionicons name="flower-outline" size={32} color={BRAND_ACCENT} />
          </View>
          <View style={styles.bannerBody}>
            <Text style={styles.bannerTitle}>Module Preview</Text>
            <Text style={styles.bannerSub}>
              Full Ylang-ylang predictive intelligence activates when trees are
              registered. Data structures and harvest windows shown below are
              live model outputs.
            </Text>
          </View>
        </View>

        {/* Flowering Cycle Predictor */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="sunny-outline" size={16} color={BRAND_ACCENT} />
            <Text style={styles.cardTitle}>Flowering Cycle Predictor</Text>
          </View>
          <View style={styles.stageTrack}>
            {FLOWERING_STAGES.map((stage, i) => {
              const isLast = i === FLOWERING_STAGES.length - 1;
              return (
                <View key={stage.label} style={styles.stageTrackItem}>
                  <View
                    style={[
                      styles.stageNode,
                      stage.active && {
                        backgroundColor: BRAND_ACCENT,
                        borderColor: BRAND_DARK,
                      },
                    ]}
                  >
                    <Ionicons
                      name={stage.icon}
                      size={12}
                      color={stage.active ? BRAND_DARK : colors.textMuted}
                    />
                  </View>
                  <Text
                    style={[
                      styles.stageTrackLabel,
                      stage.active && {
                        color: BRAND_ACCENT,
                        fontWeight: "800",
                      },
                    ]}
                  >
                    {stage.daysRange}
                  </Text>
                  {!isLast && <View style={styles.stageConnector} />}
                </View>
              );
            })}
          </View>
          <View style={styles.stageList}>
            {FLOWERING_STAGES.map((stage) => (
              <View
                key={stage.label}
                style={[styles.stageRow, stage.active && styles.stageRowActive]}
              >
                <View
                  style={[
                    styles.stageIconWrap,
                    stage.active
                      ? { backgroundColor: BRAND_ACCENT }
                      : { backgroundColor: BRAND_LIGHT },
                  ]}
                >
                  <Ionicons
                    name={stage.icon}
                    size={14}
                    color={stage.active ? BRAND_DARK : BRAND_MID}
                  />
                </View>
                <View style={styles.stageInfo}>
                  <View style={styles.stageTitleRow}>
                    <Text
                      style={[
                        styles.stageLabel,
                        stage.active && { color: BRAND_DARK },
                      ]}
                    >
                      {stage.label}
                    </Text>
                    <Text style={styles.stageDays}>{stage.daysRange}</Text>
                    {stage.active && (
                      <View style={styles.activeNowBadge}>
                        <Text style={styles.activeNowText}>NOW</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.stageDesc}>{stage.desc}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Oil Yield Grades */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="flask-outline" size={16} color={BRAND_MID} />
            <Text style={styles.cardTitle}>Oil Yield Grades</Text>
          </View>
          {OIL_GRADES.map((grade) => (
            <OilGradeRow key={grade.grade} grade={grade} />
          ))}
        </View>

        {/* Harvest Window Calendar */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="calendar-outline" size={16} color={BRAND_MID} />
            <Text style={styles.cardTitle}>Annual Harvest Windows</Text>
          </View>
          <View style={styles.calendar}>
            {HARVEST_CALENDAR.map((m, idx) => (
              <View key={m.month} style={styles.calendarMonth}>
                <View style={styles.calendarBarWrap}>
                  <View
                    style={[
                      styles.calendarBar,
                      {
                        height: Math.max(4, m.bloomIntensity * 52),
                        backgroundColor:
                          m.expected ? BRAND_ACCENT : colors.border,
                        opacity: idx === currentMonth ? 1 : 0.75,
                      },
                    ]}
                  />
                  {idx === currentMonth && (
                    <View style={styles.calendarNowLine} />
                  )}
                </View>
                <Text
                  style={[
                    styles.calendarLabel,
                    m.expected && { color: BRAND_MID, fontWeight: "700" },
                    idx === currentMonth && {
                      color: BRAND_ACCENT,
                      fontWeight: "800",
                    },
                  ]}
                >
                  {m.month}
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.calendarLegend}>
            <View style={styles.calendarLegendItem}>
              <View
                style={[styles.calendarLegendDot, { backgroundColor: BRAND_ACCENT }]}
              />
              <Text style={styles.calendarLegendText}>Harvest window</Text>
            </View>
            <View style={styles.calendarLegendItem}>
              <View
                style={[styles.calendarLegendDot, { backgroundColor: colors.border }]}
              />
              <Text style={styles.calendarLegendText}>Non-harvest</Text>
            </View>
          </View>
        </View>

        {/* Key Performance Indicators (preview) */}
        <View style={[styles.kpiCard, { backgroundColor: BRAND_DARK }]}>
          <Text style={styles.kpiTitle}>Predictive KPIs</Text>
          <Text style={styles.kpiSub}>
            Metrics below populate once Ylang-ylang trees are onboarded to your
            portfolio.
          </Text>
          <View style={styles.kpiGrid}>
            {[
              { label: "Est. Oil / Tree", value: "—", unit: "kg/yr" },
              { label: "Next Harvest", value: "—", unit: "date" },
              { label: "Grade Mix", value: "—", unit: "Extra:I:II" },
              { label: "Yield / Ha", value: "—", unit: "kg" },
            ].map((kpi) => (
              <View key={kpi.label} style={styles.kpiItem}>
                <Text style={styles.kpiValue}>{kpi.value}</Text>
                <Text style={styles.kpiUnit}>{kpi.unit}</Text>
                <Text style={styles.kpiLabel}>{kpi.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function OilGradeRow({ grade }: { grade: OilGrade }) {
  return (
    <View style={styles.gradeRow}>
      <View style={[styles.gradeBadge, { backgroundColor: `${grade.color}18` }]}>
        <Text style={[styles.gradeBadgeText, { color: grade.color }]}>
          {grade.grade}
        </Text>
      </View>
      <View style={styles.gradeBody}>
        <View style={styles.gradeTitleRow}>
          <Text style={styles.gradeLabel}>{grade.label}</Text>
          <Text style={[styles.gradeYield, { color: grade.color }]}>
            {grade.yieldRange}
          </Text>
        </View>
        <Text style={styles.gradeDesc}>{grade.description}</Text>
        <View style={styles.gradeBarBg}>
          <View
            style={[
              styles.gradeBar,
              { width: `${grade.valuePct}%`, backgroundColor: grade.color },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: layout.screenPaddingX,
    paddingVertical: 12,
    gap: 10,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  headerEyebrow: {
    fontSize: 11,
    fontStyle: "italic",
    color: "rgba(255,255,255,0.5)",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.surface,
  },
  comingSoonBadge: {
    backgroundColor: `${BRAND_ACCENT}25`,
    borderRadius: radii.badge,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: `${BRAND_ACCENT}40`,
  },
  comingSoonText: {
    fontSize: 9,
    fontWeight: "800",
    color: BRAND_ACCENT,
    letterSpacing: 0.8,
  },

  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 16,
    gap: layout.cardGap,
  },

  /* Banner */
  banner: {
    flexDirection: "row",
    borderRadius: radii.card,
    padding: 18,
    gap: 14,
    alignItems: "flex-start",
    ...shadows.button,
  },
  bannerLeft: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: `${BRAND_ACCENT}20`,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  bannerBody: {
    flex: 1,
    gap: 5,
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: BRAND_ACCENT,
  },
  bannerSub: {
    fontSize: 12,
    color: "rgba(255,255,255,0.6)",
    lineHeight: 17,
  },

  /* Cards */
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 18,
    ...shadows.card,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
    flex: 1,
  },

  /* Stage track */
  stageTrack: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    paddingHorizontal: 2,
  },
  stageTrackItem: {
    flex: 1,
    alignItems: "center",
    position: "relative",
  },
  stageNode: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: BRAND_LIGHT,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  stageTrackLabel: {
    fontSize: 8,
    fontWeight: "600",
    color: colors.textMuted,
    marginTop: 3,
    textAlign: "center",
  },
  stageConnector: {
    position: "absolute",
    top: 14,
    left: "50%",
    right: "-50%",
    height: 2,
    backgroundColor: colors.border,
    zIndex: 0,
  },
  stageList: {
    gap: 8,
  },
  stageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 12,
    padding: 10,
  },
  stageRowActive: {
    backgroundColor: BRAND_LIGHT,
  },
  stageIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  stageInfo: {
    flex: 1,
    gap: 2,
  },
  stageTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stageLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    flex: 1,
  },
  stageDays: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: "600",
  },
  activeNowBadge: {
    backgroundColor: BRAND_ACCENT,
    borderRadius: radii.badge,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  activeNowText: {
    fontSize: 8,
    fontWeight: "800",
    color: BRAND_DARK,
    letterSpacing: 0.6,
  },
  stageDesc: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 15,
  },

  /* Oil grades */
  gradeRow: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  gradeBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  gradeBadgeText: {
    fontSize: 14,
    fontWeight: "800",
  },
  gradeBody: {
    flex: 1,
    gap: 5,
  },
  gradeTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  gradeLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  gradeYield: {
    fontSize: 12,
    fontWeight: "700",
  },
  gradeDesc: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 15,
  },
  gradeBarBg: {
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
    overflow: "hidden",
  },
  gradeBar: {
    height: "100%",
    borderRadius: 2,
  },

  /* Calendar */
  calendar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
    height: 80,
    marginBottom: 8,
  },
  calendarMonth: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    justifyContent: "flex-end",
  },
  calendarBarWrap: {
    alignItems: "center",
    justifyContent: "flex-end",
    height: 58,
    position: "relative",
  },
  calendarBar: {
    width: 14,
    borderRadius: 4,
    minHeight: 4,
  },
  calendarNowLine: {
    position: "absolute",
    top: 0,
    left: -2,
    right: -2,
    height: 2,
    backgroundColor: BRAND_ACCENT,
    borderRadius: 1,
  },
  calendarLabel: {
    fontSize: 8,
    fontWeight: "600",
    color: colors.textMuted,
    textAlign: "center",
  },
  calendarLegend: {
    flexDirection: "row",
    gap: 16,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  calendarLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  calendarLegendDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  calendarLegendText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
  },

  /* KPI card */
  kpiCard: {
    borderRadius: radii.card,
    padding: 20,
    gap: 14,
    ...shadows.button,
  },
  kpiTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: BRAND_ACCENT,
  },
  kpiSub: {
    fontSize: 12,
    color: "rgba(255,255,255,0.55)",
    lineHeight: 17,
  },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  kpiItem: {
    width: "47%",
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 14,
    padding: 14,
    gap: 3,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.surface,
  },
  kpiUnit: {
    fontSize: 10,
    color: "rgba(255,255,255,0.4)",
    fontWeight: "600",
  },
  kpiLabel: {
    fontSize: 11,
    color: "rgba(255,255,255,0.5)",
    marginTop: 2,
  },

  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
