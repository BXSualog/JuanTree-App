import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadows } from "../constants/shadows";
import { colors, radii } from "../constants/theme";
import { api, formatDiameterInches, type ApiTree, type ApiTreeMetric } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import { openTreeScan } from "../lib/plantDoctorRoutes";

const { width: SCREEN_W } = Dimensions.get("window");
const HERO_HEIGHT = 260;
const CHART_H = 64;

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

interface TreeDetailModalProps {
  tree: ApiTree | null;
  onClose: () => void;
}

function getStatusColor(status: string): string {
  switch (status) {
    case "HEALTHY":
      return colors.healthy;
    case "MONITORING":
      return colors.monitoring;
    case "AT_RISK":
      return colors.atRisk;
    default:
      return colors.dead;
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "HEALTHY":
      return "Healthy";
    case "MONITORING":
      return "Due Care";
    case "AT_RISK":
      return "Intensive Care";
    default:
      return "Inactive";
  }
}

function formatAge(months: number | null | undefined): string {
  if (months == null) return "—";
  if (months < 12) return `${months} mo`;
  const years = Math.floor(months / 12);
  const rem = months % 12;
  return rem > 0 ? `${years}y ${rem}mo` : `${years} Yrs`;
}

function soilMoisturePercent(level: number | null | undefined): string {
  if (level == null) return "—";
  return `${level * 20}%`;
}

function formatMetricLabel(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function GrowthChart({ metrics }: { metrics: ApiTreeMetric[] }) {
  const points = useMemo(() => {
    const withHeight = metrics
      .filter((m) => m.heightM != null && Number.isFinite(m.heightM))
      .slice()
      .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime());
    return withHeight.length ? withHeight : metrics.slice().sort(
      (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime(),
    );
  }, [metrics]);

  if (points.length === 0) {
    return (
      <Text style={chartStyles.empty}>
        No measurement history yet. Growth will appear after steward field visits.
      </Text>
    );
  }

  const values = points.map((p) => p.heightM ?? p.diameterCm ?? p.healthScore ?? 0);
  const max = Math.max(...values, 0.01);
  const barW = (SCREEN_W - 88) / Math.max(points.length, 1);

  return (
    <View>
      <View style={chartStyles.chartWrap}>
        {points.map((point, i) => {
          const v = values[i] / max;
          const isLast = i === points.length - 1;
          const barH = Math.max(8, Math.round(v * CHART_H));
          return (
            <View key={point.recordedAt + i} style={[chartStyles.barCol, { width: barW }]}>
              <View style={chartStyles.barBg}>
                <View
                  style={[
                    chartStyles.barFill,
                    {
                      height: barH,
                      backgroundColor: isLast ? colors.primary : colors.sage,
                      opacity: isLast ? 1 : 0.55 + (i / points.length) * 0.35,
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>
      <View style={chartStyles.labelRow}>
        {points.map((point, i) => (
          <Text key={point.recordedAt + i} style={[chartStyles.barLabel, { width: barW }]} numberOfLines={1}>
            {formatMetricLabel(point.recordedAt)}
          </Text>
        ))}
      </View>
      <Text style={chartStyles.chartNote}>
        {points.some((p) => p.heightM != null) ? "Height (m)" : "Live metric history"}
      </Text>
    </View>
  );
}

const chartStyles = StyleSheet.create({
  chartWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: CHART_H + 4,
    paddingHorizontal: 0,
  },
  barCol: { alignItems: "center", justifyContent: "flex-end" },
  barBg: { justifyContent: "flex-end", width: "60%", borderRadius: 4, overflow: "hidden" },
  barFill: { borderRadius: 4, width: "100%" },
  labelRow: { flexDirection: "row", marginTop: 4 },
  barLabel: { fontSize: 9, color: colors.textMuted, textAlign: "center", fontWeight: "600" },
  chartNote: { fontSize: 10, color: colors.primary, fontWeight: "700", marginTop: 6, alignSelf: "flex-end" },
  empty: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
});

interface TimelineItemProps {
  date: string;
  title: string;
  description: string;
  type: "completed" | "scheduled" | "upcoming";
}

function TimelineItem({ date, title, description, type }: TimelineItemProps) {
  const dotColor =
    type === "scheduled"
      ? colors.monitoring
      : type === "completed"
        ? colors.healthy
        : colors.border;

  return (
    <View style={tlStyles.item}>
      <View style={tlStyles.dotCol}>
        <View style={[tlStyles.dot, { borderColor: dotColor, backgroundColor: type === "completed" ? dotColor : "transparent" }]} />
        <View style={tlStyles.line} />
      </View>
      <View style={tlStyles.content}>
        <View style={tlStyles.titleRow}>
          <Text style={tlStyles.title}>{title}</Text>
          {type === "scheduled" && (
            <View style={tlStyles.upcomingBadge}>
              <Text style={tlStyles.upcomingText}>Upcoming</Text>
            </View>
          )}
        </View>
        <Text style={tlStyles.date}>{date}</Text>
        <Text style={tlStyles.desc}>{description}</Text>
      </View>
    </View>
  );
}

const tlStyles = StyleSheet.create({
  item: { flexDirection: "row", gap: 14, marginBottom: 4 },
  dotCol: { alignItems: "center", width: 16 },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    marginTop: 2,
  },
  line: { flex: 1, width: 2, backgroundColor: colors.border, marginTop: 4, borderRadius: 1 },
  content: { flex: 1, paddingBottom: 20 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  title: { fontSize: 13, fontWeight: "700", color: colors.text, flex: 1 },
  upcomingBadge: {
    backgroundColor: colors.monitoring + "22",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  upcomingText: { fontSize: 10, fontWeight: "700", color: colors.monitoring },
  date: { fontSize: 12, color: colors.textMuted, marginTop: 2, fontWeight: "600" },
  desc: { fontSize: 12, color: colors.textMuted, marginTop: 3, lineHeight: 17 },
});

function StatPill({ icon, label, value }: { icon: IoniconName; label: string; value: string }) {
  return (
    <View style={styles.statPill}>
      <Ionicons name={icon} size={16} color={colors.primary} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function SectionCard({ icon, title, children }: { icon: IoniconName; title: string; children: React.ReactNode }) {
  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIconWrap}>
          <Ionicons name={icon} size={15} color={colors.primary} />
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function SoilRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.soilRow}>
      <Text style={styles.soilLabel}>{label}</Text>
      <Text style={styles.soilValue}>{value}</Text>
    </View>
  );
}

export function TreeDetailModal({ tree, onClose }: TreeDetailModalProps) {
  const insets = useSafeAreaInsets();
  const { accessToken } = useAuth();
  const [metrics, setMetrics] = useState<ApiTreeMetric[]>([]);
  const [detailTree, setDetailTree] = useState<ApiTree | null>(tree);
  const [loadingMetrics, setLoadingMetrics] = useState(false);

  useEffect(() => {
    setDetailTree(tree);
    setMetrics([]);
    if (!tree || !accessToken) return;

    let active = true;
    setLoadingMetrics(true);
    api
      .getTreeDetail(accessToken, tree.id)
      .then((data) => {
        if (!active) return;
        setDetailTree({ ...tree, ...data.tree });
        setMetrics(data.metrics);
      })
      .catch(() => {
        if (active) setMetrics([]);
      })
      .finally(() => {
        if (active) setLoadingMetrics(false);
      });

    return () => {
      active = false;
    };
  }, [tree?.id, accessToken]);

  if (!tree || !detailTree) return null;

  const statusColor = getStatusColor(detailTree.status);
  const statusLabel = getStatusLabel(detailTree.status);
  const timeline = metrics
    .slice()
    .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime())
    .slice(0, 5);

  return (
    <Modal
      visible={!!tree}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroWrap}>
            {detailTree.photoUrl ? (
              <Image source={{ uri: detailTree.photoUrl }} style={styles.heroImg} resizeMode="cover" />
            ) : (
              <LinearGradient
                colors={[colors.primaryDark, colors.primary, colors.sage]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.heroImg}
              >
                <Ionicons name="leaf" size={64} color="rgba(255,255,255,0.3)" />
              </LinearGradient>
            )}

            <LinearGradient
              colors={["transparent", "rgba(0,0,0,0.72)"]}
              style={styles.heroBottomGradient}
            >
              <View style={styles.heroStatusRow}>
                <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
                  <View style={styles.statusDot} />
                  <Text style={styles.statusBadgeText}>{statusLabel}</Text>
                </View>
              </View>
            </LinearGradient>
          </View>

          <View style={styles.titleBlock}>
            <Text style={styles.speciesName}>{detailTree.species}</Text>
            <Text style={styles.locationLine}>
              {detailTree.tag} · {detailTree.plot}
            </Text>
          </View>

          <View style={styles.statsRow}>
            <StatPill icon="arrow-up-outline" label="HEIGHT" value={detailTree.height ?? "—"} />
            <View style={styles.statDivider} />
            <StatPill icon="resize-outline" label="DIAMETER" value={formatDiameterInches(detailTree.diameter) ?? "—"} />
            <View style={styles.statDivider} />
            <StatPill icon="time-outline" label="AGE" value={formatAge(detailTree.ageMonths)} />
          </View>

          <SectionCard icon="analytics-outline" title="Soil Analysis">
            <SoilRow label="Soil Type" value="—" />
            <View style={styles.soilDivider} />
            <SoilRow label="Soil Moisture" value={soilMoisturePercent(detailTree.soilMoisture)} />
            <View style={styles.soilDivider} />
            <SoilRow label="Age" value={formatAge(detailTree.ageMonths)} />
          </SectionCard>

          <SectionCard icon="trending-up-outline" title="Growth Trend">
            {loadingMetrics ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <GrowthChart metrics={metrics} />
            )}
          </SectionCard>

          <SectionCard icon="calendar-outline" title="Measurement History">
            <View style={{ marginTop: 8, gap: 0 }}>
              {timeline.length === 0 ? (
                <Text style={chartStyles.empty}>No field measurements recorded yet.</Text>
              ) : (
                timeline.map((entry, index) => (
                  <TimelineItem
                    key={entry.recordedAt + index}
                    type="completed"
                    date={new Date(entry.recordedAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                    title={
                      entry.heightM != null
                        ? `Height ${entry.heightM.toFixed(2)} m`
                        : entry.diameterCm != null
                          ? `Diameter ${entry.diameterCm.toFixed(1)} cm`
                          : "Field measurement"
                    }
                    description={
                      [
                        entry.healthScore != null ? `Health ${entry.healthScore}/100` : null,
                        entry.soilMoistureLevel != null
                          ? `Soil moisture ${entry.soilMoistureLevel * 20}%`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Recorded by steward visit"
                    }
                  />
                ))
              )}
            </View>
          </SectionCard>

          <Pressable
            style={({ pressed }) => [styles.scanBtn, pressed && { opacity: 0.88 }]}
            onPress={() => {
              onClose();
              openTreeScan({ treeId: detailTree.id, treeTag: detailTree.tag });
            }}
            accessibilityRole="button"
            accessibilityLabel="Scan this tree with Dr Juan"
          >
            <Ionicons name="medkit-outline" size={18} color={colors.surface} />
            <Text style={styles.scanBtnText}>Scan with Dr Juan</Text>
          </Pressable>

          <View style={styles.coordRow}>
            <Ionicons name="location-outline" size={13} color={colors.textMuted} />
            <Text style={styles.coordText}>
              {detailTree.lat.toFixed(5)}, {detailTree.lng.toFixed(5)}
            </Text>
          </View>
        </ScrollView>

        <View style={[styles.floatingBack, { top: insets.top + 10 }]}>
          <Pressable style={styles.backBtn} onPress={onClose} hitSlop={10}>
            <Ionicons name="chevron-back" size={20} color="#fff" />
          </Pressable>
          <View style={styles.treeIdBadge}>
            <Text style={styles.treeIdText}>Tree ID: #{detailTree.tag}</Text>
          </View>
          <View style={{ width: 38 }} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  heroWrap: {
    height: HERO_HEIGHT,
    marginHorizontal: -20,
    marginTop: 0,
    backgroundColor: colors.primaryDark,
    overflow: "hidden",
    marginBottom: 20,
  },
  heroImg: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  heroBottomGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
    justifyContent: "flex-end",
    paddingBottom: 14,
    paddingHorizontal: 18,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  treeIdBadge: {
    backgroundColor: "rgba(0,0,0,0.35)",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  treeIdText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  heroStatusRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "rgba(255,255,255,0.85)",
  },
  statusBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  floatingBack: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    zIndex: 10,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 0,
    gap: 14,
  },
  titleBlock: { gap: 4 },
  speciesName: {
    fontSize: 28,
    fontWeight: "900",
    color: colors.text,
    lineHeight: 33,
    letterSpacing: -0.3,
  },
  locationLine: {
    fontSize: 14,
    color: colors.textMuted,
    fontWeight: "500",
  },
  statsRow: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "space-evenly",
    ...shadows.card,
  },
  statPill: {
    alignItems: "center",
    gap: 4,
    flex: 1,
  },
  statValue: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
    marginTop: 2,
  },
  statLabel: {
    fontSize: 9,
    fontWeight: "700",
    color: colors.textMuted,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: colors.border,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 16,
    ...shadows.card,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  sectionIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: -0.1,
  },
  soilRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
  },
  soilLabel: {
    fontSize: 13,
    color: colors.textMuted,
    fontWeight: "500",
  },
  soilValue: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  soilDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginHorizontal: -4,
  },
  scanBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.input,
    paddingVertical: 14,
    marginBottom: 16,
  },
  scanBtnText: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.surface,
  },
  coordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    justifyContent: "center",
    paddingVertical: 4,
  },
  coordText: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: "500",
  },
});
