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

type InoculationPhase = "pre" | "active" | "post" | "resin" | "harvest";

interface PhaseConfig {
  label: string;
  shortLabel: string;
  icon: IoniconName;
  color: string;
  bg: string;
  count: number;
  desc: string;
}

interface ResinProxy {
  label: string;
  value: string | number;
  unit: string;
  pct?: number;
  icon: IoniconName;
  color: string;
  desc: string;
}

interface InoculationWindow {
  treeId: string;
  plot: string;
  windowOpen: string;
  daysTil: number;
  phase: InoculationPhase;
}

const PHASES: Record<InoculationPhase, PhaseConfig> = {
  pre: {
    label: "Pre-Inoculation",
    shortLabel: "Pre-Inoc",
    icon: "time-outline",
    color: colors.textMuted,
    bg: colors.mintSoft,
    count: 38,
    desc: "Maturing trees not yet eligible for inoculation",
  },
  active: {
    label: "Active Inoculation",
    shortLabel: "Active",
    icon: "flask",
    color: colors.primary,
    bg: "#E0F4EF",
    count: 21,
    desc: "Currently undergoing Phialophora parasitica protocol",
  },
  post: {
    label: "Post-Inoculation",
    shortLabel: "Post-Inoc",
    icon: "checkmark-circle",
    color: colors.healthy,
    bg: "#E6F7EF",
    count: 47,
    desc: "Inoculation complete, monitoring resin response",
  },
  resin: {
    label: "Resin Development",
    shortLabel: "Resin Dev",
    icon: "sparkles",
    color: "#9B6FD4",
    bg: "#F0EBF8",
    count: 12,
    desc: "Active oleoresin accumulation confirmed",
  },
  harvest: {
    label: "Harvest Ready",
    shortLabel: "Ready",
    icon: "leaf",
    color: "#C4842A",
    bg: "#FBF0CE",
    count: 6,
    desc: "Estimated optimal extraction window",
  },
};

const PHASE_ORDER: InoculationPhase[] = [
  "pre",
  "active",
  "post",
  "resin",
  "harvest",
];

const RESIN_PROXIES: ResinProxy[] = [
  {
    label: "Resin Saturation",
    value: 63,
    unit: "%",
    pct: 63,
    icon: "water",
    color: "#9B6FD4",
    desc: "Avg oleoresin fill across post-inoculation trees",
  },
  {
    label: "Chromone Index",
    value: 4.2,
    unit: "CI",
    pct: 70,
    icon: "flask",
    color: colors.primary,
    desc: "Agarwood-specific chromone compound concentration",
  },
  {
    label: "Sesquiterpene Profile",
    value: 78,
    unit: "%",
    pct: 78,
    icon: "leaf",
    color: colors.healthy,
    desc: "Proportion of high-value sesquiterpene fraction",
  },
  {
    label: "Oleoresin Grade",
    value: "A–",
    unit: "",
    icon: "star-half",
    color: "#C4842A",
    desc: "Projected commercial grade at current trajectory",
  },
];

const UPCOMING_WINDOWS: InoculationWindow[] = [
  {
    treeId: "AQ-047",
    plot: "Plot B – Sector 2",
    windowOpen: "Jun 28",
    daysTil: 16,
    phase: "pre",
  },
  {
    treeId: "AQ-103",
    plot: "Plot A – Sector 1",
    windowOpen: "Jul 2",
    daysTil: 20,
    phase: "pre",
  },
  {
    treeId: "AQ-019",
    plot: "Plot C – Sector 4",
    windowOpen: "Jul 14",
    daysTil: 32,
    phase: "pre",
  },
];

export default function AquilariaScreen() {
  const insets = useSafeAreaInsets();
  const topPadding = useHeaderTopPadding();
  const totalTrees = Object.values(PHASES).reduce((s, p) => s + p.count, 0);
  const inoculatedCount =
    PHASES.active.count + PHASES.post.count + PHASES.resin.count + PHASES.harvest.count;
  const inoculatedPct = Math.round((inoculatedCount / totalTrees) * 100);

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
          <Ionicons name="chevron-back" size={22} color={colors.surface} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerEyebrow}>Aquilaria malaccensis</Text>
          <Text style={styles.headerTitle}>Agarwood Module</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Overview stats */}
        <View style={styles.overviewRow}>
          <OverviewStat value={`${totalTrees}`} label="Total Trees" icon="leaf" color={colors.sage} />
          <View style={styles.overviewDivider} />
          <OverviewStat value={`${inoculatedPct}%`} label="Inoculated" icon="flask-outline" color="#C8D8FF" />
          <View style={styles.overviewDivider} />
          <OverviewStat value="88%" label="Avg Health" icon="heart-outline" color={colors.healthy} />
          <View style={styles.overviewDivider} />
          <OverviewStat value="4.2 yr" label="Avg Age" icon="time-outline" color={colors.sage} />
        </View>

        {/* Inoculation Phase Pipeline */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="git-branch-outline" size={16} color={colors.primary} />
            <Text style={styles.cardTitle}>Inoculation Phase Pipeline</Text>
          </View>
          {/* Phase progress track */}
          <View style={styles.phaseTrack}>
            {PHASE_ORDER.map((key, i) => {
              const ph = PHASES[key];
              const isLast = i === PHASE_ORDER.length - 1;
              return (
                <View key={key} style={styles.phaseTrackItem}>
                  <View style={[styles.phaseNode, { backgroundColor: ph.bg, borderColor: ph.color }]}>
                    <Ionicons name={ph.icon} size={14} color={ph.color} />
                  </View>
                  <Text style={[styles.phaseTrackLabel, { color: ph.color }]}>
                    {ph.count}
                  </Text>
                  {!isLast && (
                    <View style={styles.phaseConnector} />
                  )}
                </View>
              );
            })}
          </View>
          {/* Phase legend */}
          <View style={styles.phaseLegend}>
            {PHASE_ORDER.map((key) => {
              const ph = PHASES[key];
              return (
                <View key={key} style={styles.phaseLegendItem}>
                  <View style={[styles.phaseLegendDot, { backgroundColor: ph.color }]} />
                  <Text style={styles.phaseLegendText}>{ph.shortLabel}</Text>
                </View>
              );
            })}
          </View>
          {/* Phase detail rows */}
          <View style={styles.phaseList}>
            {PHASE_ORDER.map((key) => {
              const ph = PHASES[key];
              return (
                <View key={key} style={styles.phaseRow}>
                  <View style={[styles.phaseIconWrap, { backgroundColor: ph.bg }]}>
                    <Ionicons name={ph.icon} size={16} color={ph.color} />
                  </View>
                  <View style={styles.phaseInfo}>
                    <View style={styles.phaseTitleRow}>
                      <Text style={styles.phaseLabel}>{ph.label}</Text>
                      <Text style={[styles.phaseCount, { color: ph.color }]}>
                        {ph.count} trees
                      </Text>
                    </View>
                    <Text style={styles.phaseDesc}>{ph.desc}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Resin Development Proxies */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="sparkles" size={16} color="#9B6FD4" />
            <Text style={styles.cardTitle}>Resin Development Proxies</Text>
            <View style={styles.postInocBadge}>
              <Text style={styles.postInocText}>POST-INOC TREES</Text>
            </View>
          </View>
          <View style={styles.proxyGrid}>
            {RESIN_PROXIES.map((proxy) => (
              <ResinProxyCard key={proxy.label} proxy={proxy} />
            ))}
          </View>
        </View>

        {/* Inoculation Windows */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="calendar-outline" size={16} color={colors.primary} />
            <Text style={styles.cardTitle}>Upcoming Inoculation Windows</Text>
          </View>
          {UPCOMING_WINDOWS.map((w) => (
            <WindowRow key={w.treeId} window={w} />
          ))}
        </View>

        {/* Yield Forecast */}
        <View style={styles.yieldCard}>
          <View style={styles.yieldHeader}>
            <Ionicons name="trending-up" size={18} color={colors.sage} />
            <Text style={styles.yieldTitle}>Yield Forecast</Text>
            <View style={styles.yieldBadge}>
              <Text style={styles.yieldBadgeText}>ACTIVE TREES</Text>
            </View>
          </View>
          <View style={styles.yieldStats}>
            <View style={styles.yieldStat}>
              <Text style={styles.yieldStatLabel}>Est. Agarwood Oil</Text>
              <Text style={styles.yieldStatValue}>
                14.8
                <Text style={styles.yieldStatUnit}> L</Text>
              </Text>
              <Text style={styles.yieldStatSub}>projected @ harvest</Text>
            </View>
            <View style={styles.yieldDivider} />
            <View style={styles.yieldStat}>
              <Text style={styles.yieldStatLabel}>Avg Harvest ETA</Text>
              <Text style={styles.yieldStatValue}>
                22
                <Text style={styles.yieldStatUnit}> mo</Text>
              </Text>
              <Text style={styles.yieldStatSub}>from today</Text>
            </View>
            <View style={styles.yieldDivider} />
            <View style={styles.yieldStat}>
              <Text style={styles.yieldStatLabel}>Overall Grade</Text>
              <Text style={[styles.yieldStatValue, { color: "#C4842A" }]}>A–</Text>
              <Text style={styles.yieldStatSub}>current trajectory</Text>
            </View>
          </View>
          <View style={styles.yieldMolecular}>
            <Text style={styles.yieldMolecularLabel}>Molecular Quality Markers</Text>
            <View style={styles.yieldMolecularChips}>
              {[
                { label: "Chromones", value: "↑ High" },
                { label: "Sesquiterpenes", value: "↑ Rich" },
                { label: "Terroir Sig.", value: "PH-Native" },
              ].map((m) => (
                <View key={m.label} style={styles.molecularChip}>
                  <Text style={styles.molecularChipLabel}>{m.label}</Text>
                  <Text style={styles.molecularChipValue}>{m.value}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

      </ScrollView>
    </View>
  );
}

function OverviewStat({
  value,
  label,
  icon,
  color,
}: {
  value: string;
  label: string;
  icon: IoniconName;
  color: string;
}) {
  return (
    <View style={styles.overviewStat}>
      <Ionicons name={icon} size={14} color={color} />
      <Text style={[styles.overviewValue, { color }]}>{value}</Text>
      <Text style={styles.overviewLabel}>{label}</Text>
    </View>
  );
}

function ResinProxyCard({ proxy }: { proxy: ResinProxy }) {
  return (
    <View style={styles.proxyCard}>
      <View style={styles.proxyTop}>
        <View style={[styles.proxyIconWrap, { backgroundColor: `${proxy.color}18` }]}>
          <Ionicons name={proxy.icon} size={14} color={proxy.color} />
        </View>
        <Text style={[styles.proxyValue, { color: proxy.color }]}>
          {proxy.value}
          {proxy.unit ? (
            <Text style={styles.proxyUnit}>{proxy.unit}</Text>
          ) : null}
        </Text>
      </View>
      <Text style={styles.proxyLabel}>{proxy.label}</Text>
      {proxy.pct != null && (
        <View style={styles.proxyBarBg}>
          <View
            style={[
              styles.proxyBar,
              { width: `${proxy.pct}%`, backgroundColor: proxy.color },
            ]}
          />
        </View>
      )}
      <Text style={styles.proxyDesc}>{proxy.desc}</Text>
    </View>
  );
}

function WindowRow({ window: w }: { window: InoculationWindow }) {
  const urgent = w.daysTil <= 21;
  return (
    <View style={styles.windowRow}>
      <View style={[styles.windowDot, { backgroundColor: urgent ? colors.monitoring : colors.border }]} />
      <View style={styles.windowInfo}>
        <Text style={styles.windowTreeId}>{w.treeId}</Text>
        <Text style={styles.windowPlot}>{w.plot}</Text>
      </View>
      <View style={styles.windowMeta}>
        <Text style={[styles.windowDate, urgent && { color: colors.monitoring, fontWeight: "700" }]}>
          {w.windowOpen}
        </Text>
        <Text style={styles.windowDays}>in {w.daysTil}d</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primaryDark,
  },

  /* Header — dark green */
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
  headerSpacer: {
    width: 38,
    height: 38,
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  headerEyebrow: {
    fontSize: 11,
    fontStyle: "italic",
    color: "rgba(255,255,255,0.55)",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.surface,
  },

  scroll: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 16,
    gap: layout.cardGap,
  },

  /* Overview row — sits on dark header, bleeds into scroll */
  overviewRow: {
    flexDirection: "row",
    backgroundColor: colors.primaryDark,
    marginHorizontal: -layout.screenPaddingX,
    marginTop: -16,
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 4,
    paddingBottom: 20,
  },
  overviewStat: {
    flex: 1,
    alignItems: "center",
    gap: 3,
  },
  overviewValue: {
    fontSize: 16,
    fontWeight: "800",
  },
  overviewLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "rgba(255,255,255,0.45)",
    textAlign: "center",
  },
  overviewDivider: {
    width: 1,
    backgroundColor: "rgba(255,255,255,0.12)",
    marginVertical: 6,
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

  /* Phase pipeline */
  phaseTrack: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  phaseTrackItem: {
    flex: 1,
    alignItems: "center",
    position: "relative",
  },
  phaseNode: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  phaseTrackLabel: {
    fontSize: 11,
    fontWeight: "800",
    marginTop: 4,
  },
  phaseConnector: {
    position: "absolute",
    top: 17,
    left: "50%",
    right: "-50%",
    height: 2,
    backgroundColor: colors.border,
    zIndex: 0,
  },
  phaseLegend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  phaseLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  phaseLegendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  phaseLegendText: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textMuted,
  },
  phaseList: {
    gap: 10,
  },
  phaseRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  phaseIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  phaseInfo: {
    flex: 1,
    gap: 2,
  },
  phaseTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  phaseLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  phaseCount: {
    fontSize: 12,
    fontWeight: "700",
  },
  phaseDesc: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 15,
  },

  /* Resin proxies */
  postInocBadge: {
    backgroundColor: "#F0EBF8",
    borderRadius: radii.badge,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  postInocText: {
    fontSize: 8,
    fontWeight: "800",
    color: "#9B6FD4",
    letterSpacing: 0.6,
  },
  proxyGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  proxyCard: {
    width: "47%",
    backgroundColor: colors.background,
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  proxyTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  proxyIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  proxyValue: {
    fontSize: 22,
    fontWeight: "800",
  },
  proxyUnit: {
    fontSize: 12,
    fontWeight: "600",
  },
  proxyLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.text,
  },
  proxyBarBg: {
    height: 5,
    backgroundColor: colors.border,
    borderRadius: 3,
    overflow: "hidden",
  },
  proxyBar: {
    height: "100%",
    borderRadius: 3,
  },
  proxyDesc: {
    fontSize: 10,
    color: colors.textMuted,
    lineHeight: 14,
  },

  /* Inoculation windows */
  windowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  windowDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    flexShrink: 0,
  },
  windowInfo: {
    flex: 1,
    gap: 2,
  },
  windowTreeId: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  windowPlot: {
    fontSize: 11,
    color: colors.textMuted,
  },
  windowMeta: {
    alignItems: "flex-end",
    gap: 2,
  },
  windowDate: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  windowDays: {
    fontSize: 11,
    color: colors.textMuted,
  },

  /* Yield forecast card */
  yieldCard: {
    backgroundColor: colors.primaryDark,
    borderRadius: radii.card,
    padding: 20,
    gap: 16,
    ...shadows.button,
  },
  yieldHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  yieldTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.surface,
    flex: 1,
  },
  yieldBadge: {
    backgroundColor: "rgba(149,213,178,0.18)",
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(149,213,178,0.3)",
  },
  yieldBadgeText: {
    fontSize: 8,
    fontWeight: "800",
    color: colors.sage,
    letterSpacing: 0.6,
  },
  yieldStats: {
    flexDirection: "row",
    alignItems: "center",
  },
  yieldStat: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  yieldDivider: {
    width: 1,
    height: 44,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  yieldStatLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "rgba(255,255,255,0.5)",
    textAlign: "center",
  },
  yieldStatValue: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.surface,
    lineHeight: 28,
  },
  yieldStatUnit: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255,255,255,0.5)",
  },
  yieldStatSub: {
    fontSize: 10,
    color: "rgba(255,255,255,0.35)",
  },
  yieldMolecular: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
    paddingTop: 12,
    gap: 8,
  },
  yieldMolecularLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "rgba(255,255,255,0.45)",
    letterSpacing: 0.8,
  },
  yieldMolecularChips: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  molecularChip: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 2,
    alignItems: "center",
  },
  molecularChipLabel: {
    fontSize: 9,
    fontWeight: "600",
    color: "rgba(255,255,255,0.4)",
    letterSpacing: 0.4,
  },
  molecularChipValue: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.sage,
  },


  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
