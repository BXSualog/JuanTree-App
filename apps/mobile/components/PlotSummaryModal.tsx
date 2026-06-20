import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ComponentProps,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadows } from "../constants/shadows";
import { colors, radii } from "../constants/theme";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export interface PlotSummary {
  id: string;
  name: string;
  hectares: number;
  species: string | null;
  treeCount: number;
  healthyCount: number;
  monitoringCount: number;
  atRiskCount: number;
  fillColor: string;
}

interface PlotSummaryModalProps {
  plot: PlotSummary | null;
  onClose: () => void;
}

function StatCircle({
  icon,
  label,
  value,
  color,
}: {
  icon: IoniconName;
  label: string;
  value: string;
  color?: string;
}) {
  const iconColor = color ?? colors.primary;
  return (
    <View style={styles.statCircleWrap}>
      <View style={styles.statCircle}>
        <Ionicons name={icon} size={20} color={iconColor} />
        <Text style={[styles.statValue, color ? { color } : {}]}>{value}</Text>
      </View>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function DetailRow({ icon, label, value }: { icon: IoniconName; label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={15} color={colors.primary} />
      <View style={styles.detailText}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
  );
}

export function PlotSummaryModal({ plot, onClose }: PlotSummaryModalProps) {
  const insets = useSafeAreaInsets();

  if (!plot) return null;

  return (
    <Modal
      visible={!!plot}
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
            <LinearGradient
              colors={[colors.primaryDark, colors.primary, colors.sage]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroGradient}
            >
              <Ionicons name="map" size={64} color="rgba(255,255,255,0.3)" />
            </LinearGradient>
            <LinearGradient
              colors={["transparent", "rgba(0,0,0,0.72)"]}
              style={styles.heroBottomGradient}
            >
              <Text style={styles.heroEyebrow}>PLOT OVERVIEW</Text>
              <Text style={styles.heroTitle}>{plot.name}</Text>
            </LinearGradient>
          </View>

          <Text style={styles.metaLine}>
            {plot.hectares.toFixed(2)} ha · {plot.treeCount} {plot.treeCount === 1 ? "tree" : "trees"}
          </Text>

          <View style={styles.statRow}>
            <StatCircle
              icon="checkmark-circle-outline"
              label="HEALTHY"
              value={String(plot.healthyCount)}
              color={colors.healthy}
            />
            <StatCircle
              icon="eye-outline"
              label="MONITOR"
              value={String(plot.monitoringCount)}
              color={colors.monitoring}
            />
            <StatCircle
              icon="warning-outline"
              label="AT RISK"
              value={String(plot.atRiskCount)}
              color={colors.atRisk}
            />
          </View>

          <View style={styles.detailsCard}>
            <View style={styles.detailsHeader}>
              <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
              <Text style={styles.detailsTitle}>Plot Details</Text>
            </View>
            <DetailRow
              icon="leaf-outline"
              label="Primary species"
              value={plot.species ?? "Mixed native"}
            />
            <DetailRow
              icon="grid-outline"
              label="Coverage"
              value={`${plot.hectares.toFixed(2)} hectares in your portfolio`}
            />
          </View>
        </ScrollView>

        <View style={[styles.floatingBack, { top: insets.top + 10 }]}>
          <Pressable style={styles.backBtn} onPress={onClose} hitSlop={10} accessibilityLabel="Close">
            <Ionicons name="chevron-back" size={20} color="#fff" />
          </Pressable>
          <View style={styles.plotBadge}>
            <Text style={styles.plotBadgeText}>{plot.treeCount} trees</Text>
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
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 18,
  },
  heroWrap: {
    height: 220,
    marginHorizontal: -20,
    backgroundColor: colors.primaryDark,
    overflow: "hidden",
    marginBottom: 4,
  },
  heroGradient: {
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
    height: 100,
    justifyContent: "flex-end",
    paddingBottom: 16,
    paddingHorizontal: 18,
  },
  heroEyebrow: {
    fontSize: 11,
    fontWeight: "800",
    color: "rgba(255,255,255,0.75)",
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: "#fff",
    lineHeight: 30,
  },
  metaLine: {
    fontSize: 14,
    color: colors.textMuted,
    fontWeight: "600",
  },
  statRow: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  statCircleWrap: {
    alignItems: "center",
    gap: 6,
  },
  statCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    ...shadows.card,
  },
  statValue: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textMuted,
    letterSpacing: 0.5,
  },
  detailsCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 16,
    gap: 12,
    ...shadows.card,
  },
  detailsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  detailsTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  detailText: {
    flex: 1,
    gap: 2,
  },
  detailLabel: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: "600",
  },
  detailValue: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
    lineHeight: 19,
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
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  plotBadge: {
    backgroundColor: "rgba(0,0,0,0.35)",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  plotBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
});
