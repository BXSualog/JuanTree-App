import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadows } from "../constants/shadows";
import { colors, radii } from "../constants/theme";
import { useAuth } from "../contexts/AuthContext";
import { api, type ApiPlotReport } from "../lib/api";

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

function reportIcon(type: ApiPlotReport["type"]): IoniconName {
  if (type === "SCAN") return "medkit-outline";
  if (type === "INOCULATION") return "flask-outline";
  return "clipboard-outline";
}

export function PlotSummaryModal({ plot, onClose }: PlotSummaryModalProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { accessToken } = useAuth();
  const [reports, setReports] = useState<ApiPlotReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [startingChat, setStartingChat] = useState(false);

  useEffect(() => {
    setReports([]);
    if (!plot || !accessToken) return;

    let active = true;
    setLoadingReports(true);
    api
      .getPlotReports(accessToken, plot.id)
      .then((data) => {
        if (active) setReports(data.reports);
      })
      .catch(() => {
        if (active) setReports([]);
      })
      .finally(() => {
        if (active) setLoadingReports(false);
      });

    return () => {
      active = false;
    };
  }, [plot?.id, accessToken]);

  if (!plot) return null;

  async function messageSteward() {
    if (!accessToken || !plot) return;
    setStartingChat(true);
    try {
      const { conversationId } = await api.startConversation(accessToken, plot.id);
      onClose();
      router.push(`/(app)/investor/messages/${conversationId}`);
    } catch (error) {
      Alert.alert(
        "Could not start chat",
        error instanceof Error ? error.message : "No steward assigned to this plot.",
      );
    } finally {
      setStartingChat(false);
    }
  }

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
              label="DUE CARE"
              value={String(plot.monitoringCount)}
              color={colors.monitoring}
            />
            <StatCircle
              icon="warning-outline"
              label="INTENSIVE CARE"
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

          <Pressable
            style={[styles.messageBtn, startingChat && { opacity: 0.7 }]}
            onPress={messageSteward}
            disabled={startingChat}
          >
            {startingChat ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="chatbubble-outline" size={16} color="#fff" />
                <Text style={styles.messageBtnText}>Message steward</Text>
              </>
            )}
          </Pressable>

          <View style={styles.detailsCard}>
            <View style={styles.detailsHeader}>
              <Ionicons name="document-text-outline" size={16} color={colors.primary} />
              <Text style={styles.detailsTitle}>Recent reports</Text>
            </View>
            {loadingReports ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: 12 }} />
            ) : reports.length === 0 ? (
              <Text style={styles.emptyReports}>No field reports yet for this plot.</Text>
            ) : (
              reports.slice(0, 12).map((report) => (
                <View key={report.id} style={styles.reportRow}>
                  <View style={styles.reportIcon}>
                    <Ionicons name={reportIcon(report.type)} size={16} color={colors.primary} />
                  </View>
                  <View style={styles.reportText}>
                    <Text style={styles.reportTitle}>{report.title}</Text>
                    <Text style={styles.reportDetail}>{report.detail}</Text>
                    <Text style={styles.reportTime}>{report.time}</Text>
                  </View>
                </View>
              ))
            )}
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
  messageBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.input,
    paddingVertical: 14,
  },
  messageBtnText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
  },
  emptyReports: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 18,
  },
  reportRow: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 4,
  },
  reportIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  reportText: { flex: 1, gap: 2 },
  reportTitle: { fontSize: 13, fontWeight: "700", color: colors.text },
  reportDetail: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  reportTime: { fontSize: 11, color: colors.primary, fontWeight: "600", marginTop: 2 },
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
