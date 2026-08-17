import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useState } from "react";
import type { ComponentProps } from "react";
import { HubScreenHeader } from "../../components/HubScreenHeader";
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
  const [activeMetric, setActiveMetric] = useState<Metric>("health");
  const metricDef = METRIC_DEFS.find((m) => m.key === activeMetric)!;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["#F7FCF8", colors.background, "#EFF6FF"]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <HubScreenHeader
          icon="bar-chart-outline"
          title="Multi-Species Comparison"
          subtitle="Health, yield, growth, and ROI across aromatic crops"
          rightAction={
            <Pressable
              style={({ pressed }) => [styles.headerActionBtn, pressed && styles.pressed]}
              onPress={() => router.push("/(app)/species-hub")}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Species hub"
            >
              <Ionicons name="leaf-outline" size={20} color={colors.surface} />
            </Pressable>
          }
        />

        <View style={styles.body}>
        {/* Metric selector */}
        <View style={styles.metricSelector}>
          {METRIC_DEFS.map((m) => {
            const active = m.key === activeMetric;
            return (
              <Pressable
                key={m.key}
                style={({ pressed }) => [styles.metricChipWrap, pressed && styles.pressed]}
                onPress={() => setActiveMetric(m.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                {active ? (
                  <LinearGradient
                    colors={[colors.primary, colors.primaryLight]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.metricChipActive}
                  >
                    <Ionicons name={m.icon} size={14} color={colors.surface} />
                    <Text style={styles.metricChipTextActive}>{m.label}</Text>
                  </LinearGradient>
                ) : (
                  <LinearGradient
                    colors={["#FFFFFF", "#F8FCF9"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.metricChip}
                  >
                    <Ionicons name={m.icon} size={14} color={colors.textMuted} />
                    <Text style={styles.metricChipText}>{m.label}</Text>
                  </LinearGradient>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Bar chart comparison */}
        <LinearGradient
          colors={["#FFFFFF", "#F8FCF9"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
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
        </LinearGradient>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>Full performance matrix</Text>
        </View>
        {SPECIES_DATA.map((sp) => (
          <SpeciesMatrixCard key={sp.id} species={sp} />
        ))}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>Competitive strengths</Text>
        </View>
        {STRENGTHS.map((s) => (
          <LinearGradient
            key={s.species}
            colors={["#FFFFFF", `${s.color}08`]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.strengthCard, { borderColor: `${s.color}28` }]}
          >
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
          </LinearGradient>
        ))}

        <LinearGradient
          colors={["#1B4332", "#2D6A4F", "#40916C"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.portfolioCard}
        >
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
        </LinearGradient>
        </View>
      </ScrollView>
    </View>
  );
}

function SpeciesMatrixCard({ species: sp }: { species: SpeciesData }) {
  return (
    <Pressable
      style={({ pressed }) => [pressed && styles.pressed]}
      onPress={() =>
        router.push(
          `/(app)/species-${sp.id}` as Parameters<typeof router.push>[0]
        )
      }
      accessibilityRole="button"
    >
      <LinearGradient
        colors={["#FFFFFF", sp.bg]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.matrixCard, { borderLeftColor: sp.color }]}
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
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  scroll: { flex: 1 },
  content: {
    gap: 0,
  },
  body: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 14,
    gap: layout.cardGap,
  },
  metricSelector: {
    flexDirection: "row",
    gap: 8,
  },
  metricChipWrap: {
    flex: 1,
  },
  metricChip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  metricChipActive: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 10,
    borderRadius: 12,
    ...shadows.button,
  },
  metricChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
  },
  metricChipTextActive: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.surface,
  },
  card: {
    borderRadius: radii.card,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.36)",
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
  sectionHeader: {
    marginTop: 4,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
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
    borderRadius: radii.input,
    padding: 16,
    borderLeftWidth: 4,
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.28)",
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
    borderRadius: radii.input,
    padding: 16,
    gap: 14,
    borderWidth: 1,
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
    borderRadius: radii.card,
    padding: 20,
    gap: 12,
    overflow: "hidden",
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
