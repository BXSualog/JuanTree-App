import { useCallback, useMemo, useState, type ComponentProps } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { openTreeScan } from "../../../lib/plantDoctorRoutes";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenHeader } from "../../../components/ScreenHeader";
import {
  INOCULATION_TREES,
  isUrgent,
  PHASE_LABELS,
  searchTrees,
  type InoculationTreeProfile,
} from "../../../constants/inoculationAI";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import {
  getInoculationTreeLabel,
  getUserInoculationTrees,
  loadMergedScanHistory,
  searchUserInoculationTrees,
} from "../../../lib/inoculationUserTrees";
import type { ScanHistoryEntry } from "../../../lib/scanHistory";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

const HEALTH_COLORS = {
  healthy: colors.healthy,
  monitoring: colors.monitoring,
  at_risk: colors.atRisk,
};

export default function InoculationAIHomeScreen() {
  const insets = useSafeAreaInsets();
  const { user, accessToken } = useAuth();
  const [query, setQuery] = useState("");
  const [scanHistory, setScanHistory] = useState<ScanHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const isRegularUser = user?.role === "USER";

  const loadTrees = useCallback(async () => {
    if (!isRegularUser) return;
    setLoading(true);
    try {
      const merged = await loadMergedScanHistory(accessToken);
      setScanHistory(merged);
    } finally {
      setLoading(false);
    }
  }, [accessToken, isRegularUser]);

  useFocusEffect(
    useCallback(() => {
      void loadTrees();
    }, [loadTrees]),
  );

  const trees = useMemo(() => {
    if (isRegularUser) {
      return searchUserInoculationTrees(scanHistory, query);
    }
    return searchTrees(query);
  }, [isRegularUser, query, scanHistory]);

  const urgentCount = useMemo(() => {
    if (isRegularUser) {
      return getUserInoculationTrees(scanHistory).filter((tree) => isUrgent(tree)).length;
    }
    return INOCULATION_TREES.filter((tree) => isUrgent(tree)).length;
  }, [isRegularUser, scanHistory]);

  return (
    <View style={styles.root}>
      <ScreenHeader
        eyebrow="Aquilaria resin induction"
        title="Inoculation AI"
        subtitle={
          isRegularUser
            ? "Aquilaria scans from your field history"
            : "Per-tree assessor for inoculation windows and protocols"
        }
        showBrand={false}
        showNotifications={false}
        showProfile={false}
        showBack
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={18} color={colors.sage} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={
              isRegularUser ? "Search scan or species…" : "Search tree ID or plot…"
            }
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            autoCorrect={false}
            autoCapitalize="characters"
            accessibilityLabel="Search inoculation trees"
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery("")} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.chipRow}>
          <InfoChip icon="leaf-outline" label="Aquilaria-only" />
          <InfoChip
            icon={isRegularUser ? "scan-outline" : "location-outline"}
            label={isRegularUser ? "Your scans" : "PH Terroir"}
          />
          <InfoChip icon="flask-outline" label="Steward protocol" />
        </View>

        {urgentCount > 0 ? (
          <View style={styles.alertBanner}>
            <Ionicons name="time-outline" size={16} color={colors.monitoring} />
            <Text style={styles.alertText}>
              {urgentCount} tree{urgentCount > 1 ? "s" : ""} with inoculation
              window within 21 days
            </Text>
          </View>
        ) : null}

        <Text style={styles.sectionLabel}>
          {isRegularUser ? "YOUR AQUILARIA SCANS" : "PRIORITY QUEUE"} ({trees.length})
        </Text>

        {loading ? (
          <View style={styles.emptyWrap}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : trees.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Ionicons name="flask-outline" size={32} color={colors.sage} />
            <Text style={styles.emptyTitle}>
              {isRegularUser
                ? query
                  ? "No scans match your search."
                  : "No Aquilaria scans yet"
                : "No trees match your search."}
            </Text>
            {isRegularUser && !query ? (
              <Text style={styles.emptyText}>
                Scan an Aquilaria tree with Dr. Juan to assess inoculation eligibility.
              </Text>
            ) : (
              <Text style={styles.emptyText}>
                {isRegularUser ? "Try a different search term." : "Adjust your search."}
              </Text>
            )}
          </View>
        ) : (
          <View style={styles.list}>
            {trees.map((tree) => (
              <TreeQueueRow key={tree.treeId} tree={tree} />
            ))}
          </View>
        )}

        <Pressable
          style={({ pressed }) => [styles.cropLink, pressed && styles.pressed]}
          onPress={() => router.push("/(app)/species-aquilaria")}
          accessibilityRole="button"
        >
          <View style={styles.cropIconWrap}>
            <Ionicons name="bar-chart" size={20} color={colors.primary} />
          </View>
          <View style={styles.cropBody}>
            <Text style={styles.cropTitle}>Full Agarwood module</Text>
            <Text style={styles.cropSub}>
              Portfolio pipeline, resin proxies, and yield forecast
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.primaryLight} />
        </Pressable>

        <View style={styles.footerNote}>
          <Ionicons
            name="information-circle-outline"
            size={14}
            color={colors.textMuted}
          />
          <Text style={styles.footerText}>
            {isRegularUser
              ? "Trees come from your recent Aquilaria scans — not plantation plots. Run Tree Scan to refresh health scores."
              : "Assessments use demo tree profiles. Run Tree Scan before field inoculation to refresh health scores."}
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.footerBar, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          style={({ pressed }) => [styles.scanBtn, pressed && styles.pressed]}
          onPress={() => openTreeScan()}
          accessibilityRole="button"
          accessibilityLabel="Run Tree Scan"
        >
          <Ionicons name="scan-outline" size={18} color={colors.surface} />
          <Text style={styles.scanBtnText}>Run Tree Scan</Text>
        </Pressable>
      </View>
    </View>
  );
}

function InfoChip({
  icon,
  label,
}: {
  icon: IoniconName;
  label: string;
}) {
  return (
    <View style={styles.infoChip}>
      <Ionicons name={icon} size={11} color={colors.primary} />
      <Text style={styles.infoChipText}>{label}</Text>
    </View>
  );
}

function TreeQueueRow({ tree }: { tree: InoculationTreeProfile }) {
  const urgent = isUrgent(tree);
  const healthColor = HEALTH_COLORS[tree.healthStatus];
  const label = getInoculationTreeLabel(tree);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        urgent && styles.rowUrgent,
        pressed && styles.pressed,
      ]}
      onPress={() =>
        router.push({
          pathname: "/(app)/inoculation-ai/[treeId]",
          params: { treeId: tree.treeId },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`Assess ${label}`}
    >
      {tree.scanPhotoUri ? (
        <Image
          source={{ uri: tree.scanPhotoUri }}
          style={styles.rowPhoto}
          resizeMode="cover"
        />
      ) : (
        <View style={[styles.scoreRing, { borderColor: healthColor }]}>
          <Text style={[styles.scoreValue, { color: healthColor }]}>
            {tree.healthScore}
          </Text>
        </View>
      )}
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={styles.rowTreeId}>{label}</Text>
          {tree.scanPhotoUri ? (
            <View style={[styles.scorePill, { borderColor: healthColor }]}>
              <Text style={[styles.scorePillText, { color: healthColor }]}>
                {tree.healthScore}
              </Text>
            </View>
          ) : null}
          {urgent ? (
            <View style={styles.urgentBadge}>
              <Text style={styles.urgentBadgeText}>URGENT</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.rowPlot}>{tree.plot}</Text>
        <View style={styles.rowMeta}>
          <Text style={styles.rowPhase}>{PHASE_LABELS[tree.phase]}</Text>
          {tree.phase === "pre" ? (
            <Text style={[styles.rowWindow, urgent && { color: colors.monitoring }]}>
              Window {tree.windowOpen} · {tree.daysTil}d
            </Text>
          ) : null}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.border} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 4,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
    ...shadows.badge,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  infoChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.mint,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  infoChipText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF9E7",
    borderRadius: radii.input,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "rgba(212,160,23,0.25)",
  },
  alertText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: colors.text,
    lineHeight: 16,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.3,
    color: colors.textMuted,
    marginBottom: 12,
  },
  list: {
    gap: layout.cardGap,
    marginBottom: layout.cardGap,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 14,
    ...shadows.card,
  },
  rowUrgent: {
    borderWidth: 1,
    borderColor: "rgba(212,160,23,0.35)",
  },
  scoreRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  rowPhoto: {
    width: 52,
    height: 52,
    borderRadius: 14,
    flexShrink: 0,
    backgroundColor: colors.mintSoft,
  },
  scorePill: {
    borderRadius: radii.badge,
    borderWidth: 1.5,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  scorePillText: {
    fontSize: 10,
    fontWeight: "800",
  },
  scoreValue: {
    fontSize: 14,
    fontWeight: "800",
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rowTreeId: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  urgentBadge: {
    backgroundColor: "#FEF9E7",
    borderRadius: radii.badge,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  urgentBadgeText: {
    fontSize: 8,
    fontWeight: "800",
    color: colors.monitoring,
    letterSpacing: 0.5,
  },
  rowPlot: {
    fontSize: 12,
    color: colors.textMuted,
  },
  rowMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 2,
  },
  rowPhase: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.primaryLight,
  },
  rowWindow: {
    fontSize: 11,
    color: colors.textMuted,
  },
  emptyWrap: {
    alignItems: "center",
    paddingVertical: 40,
    gap: 10,
    paddingHorizontal: 12,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 18,
  },
  cropLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 16,
    marginBottom: layout.cardGap,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  cropIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  cropBody: {
    flex: 1,
    gap: 2,
  },
  cropTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  cropSub: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 15,
  },
  footerNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: colors.mintSoft,
    borderRadius: radii.input,
    padding: 12,
  },
  footerText: {
    flex: 1,
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
  },
  footerBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 12,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  scanBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 14,
    ...shadows.button,
  },
  scanBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.surface,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
