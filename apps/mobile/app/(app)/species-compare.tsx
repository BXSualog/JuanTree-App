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
import { useState } from "react";
import type { ComponentProps } from "react";
import { shadows } from "../../constants/shadows";
import { colors, layout, radii } from "../../constants/theme";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

type Metric = "health" | "yield" | "growth" | "roi";

interface MetricDef {
  key: Metric;
  label: string;
  icon: IoniconName;
}

interface SpeciesData {
  id: string;
  name: string;
  scientific: string;
  color: string;
  bg: string;
  icon: IoniconName;
  live: boolean;
  metrics: Record<Metric, { value: string; numericPct: number; note?: string }>;
}

const METRIC_DEFS: MetricDef[] = [
  { key: "health", label: "Health", icon: "heart-outline" },
  { key: "yield", label: "Yield", icon: "flask-outline" },
  { key: "growth", label: "Growth", icon: "trending-up-outline" },
  { key: "roi", label: "ROI", icon: "cash-outline" },
];

const SPECIES_DATA: SpeciesData[] = [
  {
    id: "aquilaria",
    name: "Agarwood",
    scientific: "A. malaccensis",
    color: colors.primary,
    bg: colors.mint,
    icon: "leaf",
    live: true,
    metrics: {
      health: { value: "88%", numericPct: 88, note: "Avg across 124 trees" },
      yield: {
        value: "14.8 L",
        numericPct: 85,
        note: "Est. agarwood oil @ harvest",
      },
      growth: {
        value: "4.2 cm/yr",
        numericPct: 72,
        note: "Avg DBH growth rate",
      },
      roi: { value: "High", numericPct: 90, note: "Premium fragrance grade" },
    },
  },
  {
    id: "ylang",
    name: "Ylang-ylang",
    scientific: "C. odorata",
    color: "#D4940A",
    bg: "#FEF9E7",
    icon: "flower-outline",
    live: false,
    metrics: {
      health: { value: "—", numericPct: 0, note: "No trees registered" },
      yield: {
        value: "~1.0%",
        numericPct: 60,
        note: "Projected oil yield @ Extra grade",
      },
      growth: {
        value: "Fast",
        numericPct: 80,
        note: "~3yr to first harvest",
      },
      roi: {
        value: "High",
        numericPct: 75,
        note: "Extra grade commands 3× premium",
      },
    },
  },
  {
    id: "vetiver",
    name: "Vetiver",
    scientific: "C. zizanioides",
    color: "#8B6914",
    bg: "#F7F0E3",
    icon: "git-branch-outline",
    live: false,
    metrics: {
      health: { value: "—", numericPct: 0, note: "No plots registered" },
      yield: {
        value: "~8 kg/ha",
        numericPct: 45,
        note: "Projected root oil per hectare",
      },
      growth: {
        value: "Moderate",
        numericPct: 55,
        note: "~18–24 mo to harvest",
      },
      roi: {
        value: "Medium",
        numericPct: 58,
        note: "Khus oil — steady B2B demand",
      },
    },
  },
];

interface StrengthItem {
  species: string;
  metric: string;
  insight: string;
  icon: IoniconName;
  color: string;
}

const STRENGTHS: StrengthItem[] = [
  {
    species: "Agarwood",
    metric: "Molecular Quality",
    insight:
      "Highest chromone + sesquiterpene profile in Philippine native stock. Preferred by Givaudan & dsm-firmenich.",
    icon: "flask",
    color: colors.primary,
  },
  {
    species: "Ylang-ylang",
    metric: "Harvest Frequency",
    insight:
      "Multiple harvests per year once trees mature (3–4 annual bloom cycles). Fastest revenue recovery in portfolio.",
    icon: "flower-outline",
    color: "#D4940A",
  },
  {
    species: "Vetiver",
    metric: "Soil Value",
    insight:
      "Dual-purpose: root oil extraction + slope stabilization increases land value and reduces erosion risk for adjacent plots.",
    icon: "shield-checkmark-outline",
    color: "#8B6914",
  },
];

export default function SpeciesCompareScreen() {
  const insets = useSafeAreaInsets();
  const topPadding = useHeaderTopPadding();
  const [activeMetric, setActiveMetric] = useState<Metric>("health");
  const metricDef = METRIC_DEFS.find((m) => m.key === activeMetric)!;

  return (
    <View style={[styles.root, { paddingTop: topPadding }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerEyebrow}>Crop Intelligence</Text>
          <Text style={styles.headerTitle}>Multi-Species Comparison</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
          onPress={() => router.push("/(app)/species-hub")}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Species hub"
        >
          <Ionicons name="leaf-outline" size={20} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Metric selector */}
        <View style={styles.metricSelector}>
          {METRIC_DEFS.map((m) => {
            const active = m.key === activeMetric;
            return (
              <Pressable
                key={m.key}
                style={[styles.metricChip, active && styles.metricChipActive]}
                onPress={() => setActiveMetric(m.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Ionicons
                  name={m.icon}
                  size={14}
                  color={active ? colors.surface : colors.textMuted}
                />
                <Text
                  style={[
                    styles.metricChipText,
                    active && styles.metricChipTextActive,
                  ]}
                >
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Bar chart comparison */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name={metricDef.icon} size={16} color={colors.primary} />
            <Text style={styles.cardTitle}>
              {metricDef.label} Comparison
            </Text>
          </View>
          <View style={styles.barChart}>
            {SPECIES_DATA.map((sp) => {
              const m = sp.metrics[activeMetric];
              return (
                <View key={sp.id} style={styles.barRow}>
                  <View
                    style={[
                      styles.barSpeciesIcon,
                      { backgroundColor: sp.bg },
                    ]}
                  >
                    <Ionicons name={sp.icon} size={14} color={sp.color} />
                  </View>
                  <View style={styles.barNameBlock}>
                    <Text style={styles.barSpeciesName}>{sp.name}</Text>
                    <Text style={styles.barScientific}>{sp.scientific}</Text>
                  </View>
                  <View style={styles.barWrap}>
                    <View style={styles.barBg}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${m.numericPct}%`,
                            backgroundColor: sp.color,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.barValue, { color: sp.color }]}>
                      {m.value}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
          {/* Notes */}
          <View style={styles.metricNotes}>
            {SPECIES_DATA.map((sp) => (
              <View key={sp.id} style={styles.metricNoteRow}>
                <View
                  style={[styles.metricNoteDot, { backgroundColor: sp.color }]}
                />
                <Text style={styles.metricNoteText}>
                  <Text style={{ fontWeight: "700" }}>{sp.name}: </Text>
                  {sp.metrics[activeMetric].note}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Summary cards — all metrics */}
        <Text style={styles.sectionLabel}>FULL PERFORMANCE MATRIX</Text>
        {SPECIES_DATA.map((sp) => (
          <SpeciesMatrixCard key={sp.id} species={sp} />
        ))}

        {/* Competitive Strengths */}
        <Text style={[styles.sectionLabel, { marginTop: 4 }]}>
          COMPETITIVE STRENGTHS
        </Text>
        {STRENGTHS.map((s) => (
          <View key={s.species} style={styles.strengthCard}>
            <View
              style={[
                styles.strengthIconWrap,
                { backgroundColor: `${s.color}18` },
              ]}
            >
              <Ionicons name={s.icon} size={20} color={s.color} />
            </View>
            <View style={styles.strengthBody}>
              <View style={styles.strengthTitleRow}>
                <Text style={styles.strengthSpecies}>{s.species}</Text>
                <View
                  style={[
                    styles.strengthMetricBadge,
                    { backgroundColor: `${s.color}18` },
                  ]}
                >
                  <Text
                    style={[styles.strengthMetricText, { color: s.color }]}
                  >
                    {s.metric}
                  </Text>
                </View>
              </View>
              <Text style={styles.strengthInsight}>{s.insight}</Text>
            </View>
          </View>
        ))}

        {/* Portfolio value note */}
        <View style={styles.portfolioCard}>
          <View style={styles.portfolioHeader}>
            <Ionicons name="earth-outline" size={18} color={colors.primary} />
            <Text style={styles.portfolioTitle}>
              Vertical Integration Value
            </Text>
          </View>
          <Text style={styles.portfolioBody}>
            A combined Aquilaria + Ylang-ylang + Vetiver portfolio provides
            year-round fragrance raw material output, multi-grade commercial
            flexibility, and soil health co-benefits — precisely the
            "Projects at Source" profile preferred by Givaudan, dsm-firmenich,
            and Symrise.
          </Text>
          <View style={styles.buyerChips}>
            {["Givaudan", "dsm-firmenich", "Symrise", "Fragrance Du Bois"].map(
              (b) => (
                <View key={b} style={styles.buyerChip}>
                  <Text style={styles.buyerChipText}>{b}</Text>
                </View>
              )
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function SpeciesMatrixCard({ species: sp }: { species: SpeciesData }) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.matrixCard,
        { borderLeftColor: sp.color },
        pressed && styles.pressed,
      ]}
      onPress={() =>
        router.push(
          `/(app)/species-${sp.id}` as Parameters<typeof router.push>[0]
        )
      }
      accessibilityRole="button"
    >
      <View style={styles.matrixTop}>
        <View style={[styles.matrixIconWrap, { backgroundColor: sp.bg }]}>
          <Ionicons name={sp.icon} size={16} color={sp.color} />
        </View>
        <View style={styles.matrixNameBlock}>
          <Text style={styles.matrixName}>{sp.name}</Text>
          <Text style={styles.matrixScientific}>{sp.scientific}</Text>
        </View>
        {sp.live ? (
          <View style={styles.liveBadge}>
            <View style={[styles.liveDot, { backgroundColor: colors.healthy }]} />
            <Text style={[styles.liveBadgeText, { color: colors.healthy }]}>ACTIVE</Text>
          </View>
        ) : (
          <View style={styles.soonBadge}>
            <Text style={styles.soonBadgeText}>YEAR 2</Text>
          </View>
        )}
      </View>
      <View style={styles.matrixMetrics}>
        {METRIC_DEFS.map((m) => {
          const data = sp.metrics[m.key];
          return (
            <View key={m.key} style={styles.matrixMetric}>
              <Ionicons name={m.icon} size={11} color={colors.textMuted} />
              <Text style={styles.matrixMetricValue}>{data.value}</Text>
              <Text style={styles.matrixMetricLabel}>{m.label}</Text>
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },

  /* Header */
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: layout.screenPaddingX,
    paddingVertical: 10,
    backgroundColor: colors.background,
    gap: 10,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.badge,
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    gap: 1,
  },
  headerEyebrow: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textMuted,
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
  },

  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 10,
    gap: layout.cardGap,
  },

  /* Metric selector */
  metricSelector: {
    flexDirection: "row",
    gap: 8,
  },
  metricChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  metricChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  metricChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
  },
  metricChipTextActive: {
    color: colors.surface,
  },

  /* Card */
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

  sectionLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.3,
    color: colors.textMuted,
  },

  /* Bar chart */
  barChart: {
    gap: 14,
    marginBottom: 16,
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  barSpeciesIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  barNameBlock: {
    width: 80,
    gap: 1,
  },
  barSpeciesName: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.text,
  },
  barScientific: {
    fontSize: 9,
    fontStyle: "italic",
    color: colors.textMuted,
  },
  barWrap: {
    flex: 1,
    gap: 5,
  },
  barBg: {
    height: 10,
    backgroundColor: colors.border,
    borderRadius: 5,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 5,
  },
  barValue: {
    fontSize: 11,
    fontWeight: "700",
    textAlign: "right",
  },
  metricNotes: {
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
  },
  metricNoteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  metricNoteDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginTop: 4,
    flexShrink: 0,
  },
  metricNoteText: {
    flex: 1,
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
  },

  /* Matrix cards */
  matrixCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 16,
    borderLeftWidth: 4,
    gap: 12,
    ...shadows.card,
  },
  matrixTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  matrixIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  matrixNameBlock: {
    flex: 1,
    gap: 1,
  },
  matrixName: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  matrixScientific: {
    fontSize: 10,
    fontStyle: "italic",
    color: colors.textMuted,
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#E6F7EF",
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  liveBadgeText: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  soonBadge: {
    backgroundColor: colors.mintSoft,
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  soonBadgeText: {
    fontSize: 8,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.6,
  },
  matrixMetrics: {
    flexDirection: "row",
    gap: 4,
  },
  matrixMetric: {
    flex: 1,
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  matrixMetricValue: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  matrixMetricLabel: {
    fontSize: 9,
    fontWeight: "600",
    color: colors.textMuted,
    textAlign: "center",
  },

  /* Strength cards */
  strengthCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 16,
    gap: 14,
    ...shadows.card,
  },
  strengthIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  strengthBody: {
    flex: 1,
    gap: 6,
  },
  strengthTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  strengthSpecies: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  strengthMetricBadge: {
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  strengthMetricText: {
    fontSize: 10,
    fontWeight: "700",
  },
  strengthInsight: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },

  /* Portfolio card */
  portfolioCard: {
    backgroundColor: colors.primaryDark,
    borderRadius: radii.card,
    padding: 20,
    gap: 12,
    ...shadows.button,
  },
  portfolioHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  portfolioTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.surface,
  },
  portfolioBody: {
    fontSize: 13,
    color: "rgba(255,255,255,0.7)",
    lineHeight: 19,
  },
  buyerChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  buyerChip: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  buyerChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: "rgba(255,255,255,0.7)",
  },

  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
