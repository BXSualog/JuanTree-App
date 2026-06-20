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

const BRAND_DARK = "#2A1F0A";
const BRAND_ACCENT = "#C8A96A";
const BRAND_LIGHT = "#F7F0E3";
const BRAND_MID = "#8B6914";

interface RootIndicator {
  label: string;
  value: string | number;
  unit: string;
  pct?: number;
  icon: IoniconName;
  color: string;
  status: "optimal" | "moderate" | "low";
  desc: string;
}

interface GrowthStage {
  label: string;
  months: string;
  desc: string;
  active?: boolean;
  icon: IoniconName;
}

interface SoilMetric {
  label: string;
  value: string;
  optimal: string;
  icon: IoniconName;
  status: "good" | "warn" | "poor";
}

const ROOT_INDICATORS: RootIndicator[] = [
  {
    label: "Root Depth",
    value: 1.4,
    unit: "m",
    pct: 70,
    icon: "arrow-down-outline",
    color: BRAND_ACCENT,
    status: "optimal",
    desc: "Avg penetration depth — target 2.0m at maturity",
  },
  {
    label: "Root Density",
    value: 78,
    unit: "%",
    pct: 78,
    icon: "git-branch-outline",
    color: BRAND_MID,
    status: "optimal",
    desc: "Fine root network density relative to soil volume",
  },
  {
    label: "Lateral Spread",
    value: 0.9,
    unit: "m",
    pct: 60,
    icon: "resize-outline",
    color: "#A87D3A",
    status: "moderate",
    desc: "Horizontal root spread — key for slope stabilization",
  },
  {
    label: "Anchoring Score",
    value: 82,
    unit: "/100",
    pct: 82,
    icon: "shield-checkmark-outline",
    color: colors.healthy,
    status: "optimal",
    desc: "Composite soil anchoring and erosion resistance score",
  },
];

const GROWTH_STAGES: GrowthStage[] = [
  {
    label: "Establishment",
    months: "0–3 mo",
    desc: "Tiller formation, shallow root network building",
    icon: "leaf-outline",
  },
  {
    label: "Active Root Dev.",
    months: "4–12 mo",
    desc: "Deep root penetration, vertical axis extension",
    icon: "arrow-down",
    active: true,
  },
  {
    label: "Consolidation",
    months: "13–24 mo",
    desc: "Lateral spread maximization, soil binding",
    icon: "expand-outline",
  },
  {
    label: "Harvest Ready",
    months: "18–24 mo",
    desc: "Root oil content peaks — extraction window opens",
    icon: "cut-outline",
  },
];

const SOIL_METRICS: SoilMetric[] = [
  {
    label: "Soil pH",
    value: "5.8",
    optimal: "5.5–7.5",
    icon: "water-outline",
    status: "good",
  },
  {
    label: "Organic Matter",
    value: "2.3%",
    optimal: "2.0–4.0%",
    icon: "leaf",
    status: "good",
  },
  {
    label: "Slope Angle",
    value: "22°",
    optimal: "0–45°",
    icon: "trending-up-outline",
    status: "good",
  },
  {
    label: "Compaction",
    value: "Moderate",
    optimal: "Low–Mod",
    icon: "layers-outline",
    status: "warn",
  },
];

const STATUS_CONFIG = {
  good: { color: colors.healthy, bg: "#E6F7EF" },
  warn: { color: colors.monitoring, bg: "#FEF9E7" },
  poor: { color: colors.atRisk, bg: "#FDECEA" },
  optimal: { color: colors.healthy, label: "Optimal" },
  moderate: { color: colors.monitoring, label: "Moderate" },
  low: { color: colors.atRisk, label: "Low" },
};

export default function VetiverScreen() {
  const insets = useSafeAreaInsets();
  const topPadding = useHeaderTopPadding();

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
          <Text style={styles.headerEyebrow}>Chrysopogon zizanioides</Text>
          <Text style={styles.headerTitle}>Vetiver Module</Text>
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
        {/* Banner */}
        <View style={[styles.banner, { backgroundColor: BRAND_DARK }]}>
          <View style={styles.bannerIconWrap}>
            <Ionicons name="git-branch-outline" size={28} color={BRAND_ACCENT} />
          </View>
          <View style={styles.bannerBody}>
            <Text style={styles.bannerTitle}>Root Intelligence Preview</Text>
            <Text style={styles.bannerSub}>
              Vetiver root health indicators and soil stabilization metrics
              activate upon plot registration. Sample indicators shown below.
            </Text>
          </View>
        </View>

        {/* Root Health Indicators */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="git-branch-outline" size={16} color={BRAND_ACCENT} />
            <Text style={styles.cardTitle}>Root Health Indicators</Text>
          </View>
          <View style={styles.indicatorGrid}>
            {ROOT_INDICATORS.map((ind) => (
              <RootIndicatorCard key={ind.label} indicator={ind} />
            ))}
          </View>
        </View>

        {/* Root Cross-Section Visual */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="layers-outline" size={16} color={BRAND_MID} />
            <Text style={styles.cardTitle}>Root Profile Diagram</Text>
          </View>
          <View style={styles.rootDiagram}>
            {/* Soil layers */}
            <View style={styles.soilSurface}>
              <Ionicons name="leaf" size={16} color={BRAND_MID} />
              <Text style={styles.soilLabel}>Surface (0m)</Text>
            </View>
            {[
              { depth: "0.3m", density: 0.6, label: "Topsoil zone" },
              { depth: "0.7m", density: 0.85, label: "Active root zone" },
              { depth: "1.0m", density: 0.9, label: "Deep bind zone" },
              { depth: "1.4m", density: 0.7, label: "Current tip ↓" },
              { depth: "2.0m", density: 0.15, label: "Target depth" },
            ].map((layer, i) => (
              <View key={layer.depth} style={styles.soilLayer}>
                <Text style={styles.soilDepthLabel}>{layer.depth}</Text>
                <View style={styles.soilBarWrap}>
                  <View
                    style={[
                      styles.soilBar,
                      {
                        width: `${layer.density * 100}%`,
                        backgroundColor:
                          i === 3 ? BRAND_ACCENT : `${BRAND_MID}${Math.round(layer.density * 255).toString(16).padStart(2, "0")}`,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.soilLayerLabel}>{layer.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Growth Stage Tracker */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="time-outline" size={16} color={BRAND_MID} />
            <Text style={styles.cardTitle}>Growth Stage Tracker</Text>
          </View>
          {GROWTH_STAGES.map((stage) => (
            <GrowthStageRow key={stage.label} stage={stage} />
          ))}
        </View>

        {/* Soil Stabilization Index */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="shield-checkmark-outline" size={16} color={colors.healthy} />
            <Text style={styles.cardTitle}>Soil Stabilization Index</Text>
          </View>
          {/* Big score */}
          <View style={styles.stabilizationScore}>
            <View style={[styles.scoreRing, { borderColor: BRAND_ACCENT }]}>
              <Text style={[styles.scoreNum, { color: BRAND_ACCENT }]}>78</Text>
              <Text style={styles.scoreMax}>/100</Text>
            </View>
            <View style={styles.scoreMeta}>
              <Text style={styles.scoreStatusLabel}>Good</Text>
              <Text style={styles.scoreDesc}>
                Slope erosion resistance is above threshold. Lateral root
                spread continuing — full stabilization expected at 18 months.
              </Text>
            </View>
          </View>
          {/* Soil metrics */}
          <View style={styles.soilMetrics}>
            {SOIL_METRICS.map((m) => {
              const cfg = STATUS_CONFIG[m.status];
              return (
                <View key={m.label} style={styles.soilMetricRow}>
                  <View style={[styles.soilMetricIcon, { backgroundColor: cfg.bg }]}>
                    <Ionicons name={m.icon} size={14} color={cfg.color} />
                  </View>
                  <View style={styles.soilMetricInfo}>
                    <Text style={styles.soilMetricLabel}>{m.label}</Text>
                    <Text style={styles.soilMetricOptimal}>
                      Optimal: {m.optimal}
                    </Text>
                  </View>
                  <Text style={[styles.soilMetricValue, { color: cfg.color }]}>
                    {m.value}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Harvest & Oil KPIs */}
        <View style={[styles.kpiCard, { backgroundColor: BRAND_DARK }]}>
          <Text style={styles.kpiTitle}>Oil Extraction KPIs</Text>
          <Text style={styles.kpiSub}>
            Vetiver root oil data activates at harvest registration.
          </Text>
          <View style={styles.kpiRow}>
            {[
              { label: "Est. Root Oil", value: "—", unit: "kg/ha" },
              { label: "Harvest ETA", value: "—", unit: "months" },
              { label: "Khus Quality", value: "—", unit: "grade" },
            ].map((k) => (
              <View key={k.label} style={styles.kpiItem}>
                <Text style={styles.kpiValue}>{k.value}</Text>
                <Text style={styles.kpiUnit}>{k.unit}</Text>
                <Text style={styles.kpiLabel}>{k.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function RootIndicatorCard({ indicator: ind }: { indicator: RootIndicator }) {
  const statusCfg = STATUS_CONFIG[ind.status];
  return (
    <View style={styles.indicatorCard}>
      <View style={styles.indicatorTop}>
        <View
          style={[
            styles.indicatorIconWrap,
            { backgroundColor: `${ind.color}18` },
          ]}
        >
          <Ionicons name={ind.icon} size={14} color={ind.color} />
        </View>
        <View
          style={[
            styles.indicatorStatusBadge,
            { backgroundColor: `${statusCfg.color}18` },
          ]}
        >
          <Text
            style={[styles.indicatorStatusText, { color: statusCfg.color }]}
          >
            {"label" in statusCfg ? statusCfg.label : ""}
          </Text>
        </View>
      </View>
      <Text style={[styles.indicatorValue, { color: ind.color }]}>
        {ind.value}
        <Text style={styles.indicatorUnit}>{ind.unit}</Text>
      </Text>
      <Text style={styles.indicatorLabel}>{ind.label}</Text>
      {ind.pct != null && (
        <View style={styles.indicatorBarBg}>
          <View
            style={[
              styles.indicatorBar,
              { width: `${ind.pct}%`, backgroundColor: ind.color },
            ]}
          />
        </View>
      )}
      <Text style={styles.indicatorDesc}>{ind.desc}</Text>
    </View>
  );
}

function GrowthStageRow({ stage }: { stage: GrowthStage }) {
  return (
    <View
      style={[styles.growthRow, stage.active && styles.growthRowActive]}
    >
      <View
        style={[
          styles.growthIconWrap,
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
      <View style={styles.growthInfo}>
        <View style={styles.growthTitleRow}>
          <Text
            style={[
              styles.growthLabel,
              stage.active && { color: BRAND_DARK },
            ]}
          >
            {stage.label}
          </Text>
          <Text style={styles.growthMonths}>{stage.months}</Text>
          {stage.active && (
            <View style={styles.activeNowBadge}>
              <Text style={styles.activeNowText}>NOW</Text>
            </View>
          )}
        </View>
        <Text style={styles.growthDesc}>{stage.desc}</Text>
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
    backgroundColor: `${BRAND_ACCENT}22`,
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
  bannerIconWrap: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: `${BRAND_ACCENT}18`,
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

  /* Root indicators grid */
  indicatorGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  indicatorCard: {
    width: "47%",
    backgroundColor: colors.background,
    borderRadius: 16,
    padding: 14,
    gap: 5,
  },
  indicatorTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  indicatorIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  indicatorStatusBadge: {
    borderRadius: radii.badge,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  indicatorStatusText: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  indicatorValue: {
    fontSize: 22,
    fontWeight: "800",
  },
  indicatorUnit: {
    fontSize: 12,
    fontWeight: "600",
  },
  indicatorLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.text,
  },
  indicatorBarBg: {
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
    overflow: "hidden",
  },
  indicatorBar: {
    height: "100%",
    borderRadius: 2,
  },
  indicatorDesc: {
    fontSize: 10,
    color: colors.textMuted,
    lineHeight: 14,
  },

  /* Root diagram */
  rootDiagram: {
    gap: 2,
  },
  soilSurface: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: BRAND_MID,
    marginBottom: 6,
  },
  soilLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: BRAND_MID,
  },
  soilLayer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 5,
  },
  soilDepthLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textMuted,
    width: 36,
  },
  soilBarWrap: {
    flex: 1,
    height: 10,
    backgroundColor: colors.border,
    borderRadius: 5,
    overflow: "hidden",
  },
  soilBar: {
    height: "100%",
    borderRadius: 5,
  },
  soilLayerLabel: {
    fontSize: 10,
    color: colors.textMuted,
    width: 110,
  },

  /* Growth stage */
  growthRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    borderRadius: 12,
    marginBottom: 4,
  },
  growthRowActive: {
    backgroundColor: BRAND_LIGHT,
  },
  growthIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  growthInfo: {
    flex: 1,
    gap: 2,
  },
  growthTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  growthLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    flex: 1,
  },
  growthMonths: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textMuted,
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
  growthDesc: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 15,
  },

  /* Stabilization score */
  stabilizationScore: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 16,
  },
  scoreRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 5,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 0,
    flexShrink: 0,
  },
  scoreNum: {
    fontSize: 24,
    fontWeight: "800",
  },
  scoreMax: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textMuted,
    alignSelf: "flex-end",
    marginBottom: 4,
  },
  scoreMeta: {
    flex: 1,
    gap: 6,
  },
  scoreStatusLabel: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.healthy,
  },
  scoreDesc: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  soilMetrics: {
    gap: 10,
  },
  soilMetricRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  soilMetricIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  soilMetricInfo: {
    flex: 1,
    gap: 1,
  },
  soilMetricLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  soilMetricOptimal: {
    fontSize: 10,
    color: colors.textMuted,
  },
  soilMetricValue: {
    fontSize: 14,
    fontWeight: "700",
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
  kpiRow: {
    flexDirection: "row",
    gap: 10,
  },
  kpiItem: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 14,
    padding: 14,
    gap: 3,
    alignItems: "center",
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
    fontSize: 10,
    color: "rgba(255,255,255,0.5)",
    textAlign: "center",
    marginTop: 2,
  },

  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
