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
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HubScreenHeader } from "../../../components/HubScreenHeader";
import {
  isUrgent,
  PHASE_LABELS,
  type InoculationTreeProfile,
} from "../../../constants/inoculationAI";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { api } from "../../../lib/api";
import {
  buildStewardInoculationTrees,
  getStewardInoculationUrgentCount,
  searchStewardInoculationTrees,
} from "../../../lib/inoculationCandidates";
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
  const [stewardTrees, setStewardTrees] = useState<InoculationTreeProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const isRegularUser = user?.role === "USER";
  const isSteward = user?.role === "STEWARD";

  const loadTrees = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      if (isRegularUser) {
        const merged = await loadMergedScanHistory(accessToken);
        setScanHistory(merged);
        return;
      }

      if (isSteward && accessToken) {
        const [candidates, inoculations] = await Promise.all([
          api.getInoculationCandidates(accessToken),
          api.getInoculations(accessToken).catch(() => ({ inoculations: [] })),
        ]);
        setStewardTrees(
          buildStewardInoculationTrees(candidates.trees, inoculations.inoculations),
        );
        return;
      }

      setStewardTrees([]);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load trees");
      setStewardTrees([]);
    } finally {
      setLoading(false);
    }
  }, [accessToken, isRegularUser, isSteward]);

  useFocusEffect(
    useCallback(() => {
      void loadTrees();
    }, [loadTrees]),
  );

  const trees = useMemo(() => {
    if (isRegularUser) {
      return searchUserInoculationTrees(scanHistory, query);
    }
    return searchStewardInoculationTrees(stewardTrees, query);
  }, [isRegularUser, query, scanHistory, stewardTrees]);

  const urgentCount = useMemo(() => {
    if (isRegularUser) {
      return getUserInoculationTrees(scanHistory).filter((tree) => isUrgent(tree)).length;
    }
    return getStewardInoculationUrgentCount(stewardTrees);
  }, [isRegularUser, scanHistory, stewardTrees]);

  const preWindowCount = useMemo(
    () => trees.filter((tree) => tree.phase === "pre").length,
    [trees],
  );

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["#FAF8FF", colors.background, "#F3EDFF"]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.bgDecor} pointerEvents="none">
        <View style={[styles.bgOrb, styles.bgOrbTop]} />
        <View style={[styles.bgOrb, styles.bgOrbBottom]} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <HubScreenHeader
          icon="flask-outline"
          title="Inoculation AI"
          subtitle={
            isRegularUser
              ? "Aquilaria scans from your field history"
              : "Live candidates from your assigned Aquilaria plots"
          }
        />

        <View style={styles.content}>
        <LinearGradient
          colors={["#F5F3FF", "#EDE9FE", "#E9D5FF"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroBanner}
        >
          <View style={styles.heroDecor} pointerEvents="none">
            <View style={styles.heroOrb} />
          </View>
          <View style={styles.heroIconWrap}>
            <Ionicons name="flask" size={22} color="#7C3AED" />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>Aquilaria inoculation assessor</Text>
            <Text style={styles.heroText}>
              Check eligibility, resin probability, and steward protocols before
              each induction cycle.
            </Text>
          </View>
        </LinearGradient>

        <View style={styles.statsRow}>
          <StatPill
            icon="list-outline"
            value={String(trees.length)}
            label="In queue"
            colors={["#F5F3FF", "#EDE9FE"]}
            accent="#7C3AED"
            border="rgba(216, 180, 254, 0.5)"
          />
          <StatPill
            icon="time-outline"
            value={String(urgentCount)}
            label="Urgent"
            colors={["#FFFCF5", "#FEF3C7"]}
            accent="#B45309"
            border="rgba(253, 230, 138, 0.48)"
          />
          <StatPill
            icon="calendar-outline"
            value={String(preWindowCount)}
            label="Pre-window"
            colors={["#F3FAF6", "#E4F3EA"]}
            accent="#40916C"
            border="rgba(183, 228, 199, 0.52)"
          />
        </View>

        <LinearGradient
          colors={["#FFFFFF", "#FAF8FF"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.searchWrap}
        >
          <LinearGradient
            colors={["#F5F3FF", "#EDE9FE"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.searchIconWrap}
          >
            <Ionicons name="search-outline" size={17} color="#7C3AED" />
          </LinearGradient>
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
        </LinearGradient>

        <View style={styles.chipRow}>
          <InfoChip icon="leaf-outline" label="Aquilaria-only" tint="green" />
          <InfoChip
            icon={isRegularUser ? "scan-outline" : "location-outline"}
            label={isRegularUser ? "Your scans" : "Assigned plots"}
            tint="purple"
          />
          <InfoChip icon="flask-outline" label="Steward protocol" tint="amber" />
        </View>

        {urgentCount > 0 ? (
          <LinearGradient
            colors={["#FFFCF5", "#FEF3C7"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.alertBanner}
          >
            <View style={styles.alertIconWrap}>
              <Ionicons name="time-outline" size={16} color="#B45309" />
            </View>
            <Text style={styles.alertText}>
              {urgentCount} tree{urgentCount > 1 ? "s" : ""} with inoculation
              window within 21 days
            </Text>
          </LinearGradient>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>
            {isRegularUser ? "Your Aquilaria scans" : "Priority queue"}
          </Text>
          <View style={styles.sectionCount}>
            <Text style={styles.sectionCountText}>{trees.length}</Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.emptyWrap}>
            <ActivityIndicator color="#7C3AED" />
          </View>
        ) : loadError ? (
          <LinearGradient
            colors={["#FDECEA", "#FECACA"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.emptyWrap}
          >
            <Text style={styles.emptyTitle}>Could not load candidates</Text>
            <Text style={styles.emptyText}>{loadError}</Text>
            <Pressable
              style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
              onPress={() => void loadTrees()}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </Pressable>
          </LinearGradient>
        ) : trees.length === 0 ? (
          <LinearGradient
            colors={["#F5F3FF", "#EDE9FE"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.emptyWrap}
          >
            <View style={styles.emptyIconWrap}>
              <Ionicons name="flask-outline" size={28} color="#7C3AED" />
            </View>
            <Text style={styles.emptyTitle}>
              {isRegularUser
                ? query
                  ? "No scans match your search."
                  : "No Aquilaria scans yet"
                : query
                  ? "No trees match your search."
                  : "No eligible Aquilaria trees yet"}
            </Text>
            {isRegularUser && !query ? (
              <Text style={styles.emptyText}>
                Scan an Aquilaria tree with Dr. Juan to assess inoculation eligibility.
              </Text>
            ) : (
              <Text style={styles.emptyText}>
                {isRegularUser
                  ? "Try a different search term."
                  : "Eligible trees need Aquilaria species, age ≥ 5 years, and DBH ≥ 10 cm on your assigned plots."}
              </Text>
            )}
          </LinearGradient>
        ) : (
          <View style={styles.list}>
            {trees.map((tree) => (
              <TreeQueueRow key={tree.treeId} tree={tree} />
            ))}
          </View>
        )}

        <Pressable
          style={({ pressed }) => [pressed && styles.pressed]}
          onPress={() => router.push("/(app)/species-aquilaria")}
          accessibilityRole="button"
        >
          <LinearGradient
            colors={["#F3FAF6", "#E8F5EC"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cropLink}
          >
            <LinearGradient
              colors={["#FFFFFF", "#E9F7EC"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.cropIconWrap}
            >
              <Ionicons name="bar-chart" size={20} color={colors.primary} />
            </LinearGradient>
            <View style={styles.cropBody}>
              <Text style={styles.cropTitle}>Full Agarwood module</Text>
              <Text style={styles.cropSub}>
                Portfolio pipeline, resin proxies, and yield forecast
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.primaryLight} />
          </LinearGradient>
        </Pressable>

        <LinearGradient
          colors={["#FFFCF5", "#FFF7E8"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.footerNote}
        >
          <View style={styles.footerIconWrap}>
            <Ionicons
              name="information-circle-outline"
              size={14}
              color="#B45309"
            />
          </View>
          <Text style={styles.footerText}>
            {isRegularUser
              ? "Trees come from your recent Aquilaria scans — not plantation plots."
              : "Candidates come from your assigned plots. Log inoculations from each tree assessor to sync with the plantation record."}
          </Text>
        </LinearGradient>
        </View>
      </ScrollView>
    </View>
  );
}

function StatPill({
  icon,
  value,
  label,
  colors: gradientColors,
  accent,
  border,
}: {
  icon: IoniconName;
  value: string;
  label: string;
  colors: readonly [string, string];
  accent: string;
  border: string;
}) {
  return (
    <LinearGradient
      colors={[...gradientColors]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.statPill, { borderColor: border }]}
    >
      <View style={[styles.statPillIcon, { backgroundColor: `${accent}18` }]}>
        <Ionicons name={icon} size={14} color={accent} />
      </View>
      <Text style={[styles.statValue, { color: accent }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </LinearGradient>
  );
}

function InfoChip({
  icon,
  label,
  tint,
}: {
  icon: IoniconName;
  label: string;
  tint: "green" | "purple" | "amber";
}) {
  const tintStyle =
    tint === "purple"
      ? styles.chipPurple
      : tint === "amber"
        ? styles.chipAmber
        : styles.chipGreen;
  const iconColor =
    tint === "purple" ? "#7C3AED" : tint === "amber" ? "#B45309" : colors.primary;

  return (
    <View style={[styles.infoChip, tintStyle]}>
      <Ionicons name={icon} size={11} color={iconColor} />
      <Text
        style={[
          styles.infoChipText,
          tint === "purple" && styles.chipTextPurple,
          tint === "amber" && styles.chipTextAmber,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

function TreeQueueRow({ tree }: { tree: InoculationTreeProfile }) {
  const urgent = isUrgent(tree);
  const healthColor = HEALTH_COLORS[tree.healthStatus];
  const label = getInoculationTreeLabel(tree);

  return (
    <Pressable
      style={({ pressed }) => [pressed && styles.pressed]}
      onPress={() =>
        router.push({
          pathname: "/(app)/inoculation-ai/[treeId]",
          params: { treeId: tree.treeId },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`Assess ${label}`}
    >
      <LinearGradient
        colors={
          urgent
            ? (["#FFFCF5", "#FFF7E8"] as const)
            : (["#FFFFFF", "#FAF8FF"] as const)
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.row, urgent && styles.rowUrgent]}
      >
        {urgent ? (
          <View style={styles.rowAccentBar} />
        ) : (
          <View style={[styles.rowAccentBar, { backgroundColor: "#7C3AED" }]} />
        )}
        {tree.scanPhotoUri ? (
          <View style={styles.rowPhotoWrap}>
            <Image
              source={{ uri: tree.scanPhotoUri }}
              style={styles.rowPhoto}
              resizeMode="cover"
            />
          </View>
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
              <LinearGradient
                colors={["#FEF3C7", "#FDE68A"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.urgentBadge}
              >
                <Text style={styles.urgentBadgeText}>URGENT</Text>
              </LinearGradient>
            ) : null}
          </View>
          <Text style={styles.rowPlot}>{tree.plot}</Text>
          <View style={styles.rowMeta}>
            <View style={styles.phasePill}>
              <Ionicons name="flask-outline" size={10} color="#7C3AED" />
              <Text style={styles.rowPhase}>{PHASE_LABELS[tree.phase]}</Text>
            </View>
            {tree.phase === "pre" ? (
              <Text style={[styles.rowWindow, urgent && { color: colors.monitoring }]}>
                Window {tree.windowOpen} · {tree.daysTil}d
              </Text>
            ) : null}
          </View>
        </View>
        <View style={styles.rowChevronWrap}>
          <Ionicons name="chevron-forward" size={16} color="#7C3AED" />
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
  bgDecor: {
    ...StyleSheet.absoluteFill,
    overflow: "hidden",
  },
  bgOrb: {
    position: "absolute",
    borderRadius: 999,
  },
  bgOrbTop: {
    width: 220,
    height: 220,
    top: 90,
    right: -80,
    backgroundColor: "rgba(167, 139, 250, 0.1)",
  },
  bgOrbBottom: {
    width: 180,
    height: 180,
    bottom: 100,
    left: -70,
    backgroundColor: "rgba(149, 213, 178, 0.08)",
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 14,
    gap: 14,
  },
  heroBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.5)",
    padding: 16,
    overflow: "hidden",
    ...shadows.card,
  },
  heroDecor: {
    ...StyleSheet.absoluteFill,
  },
  heroOrb: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(167, 139, 250, 0.14)",
    top: -30,
    right: -20,
  },
  heroIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.82)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.42)",
    ...shadows.badge,
  },
  heroCopy: {
    flex: 1,
    gap: 4,
  },
  heroTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#5B21B6",
    letterSpacing: -0.2,
  },
  heroText: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
  },
  statPill: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    borderRadius: radii.input,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 6,
    ...shadows.badge,
  },
  statPillIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontSize: 17,
    fontWeight: "800",
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textMuted,
    textAlign: "center",
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.42)",
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...shadows.badge,
  },
  searchIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.36)",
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
  },
  infoChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  chipGreen: {
    backgroundColor: "#F3FAF6",
    borderColor: "rgba(183, 228, 199, 0.52)",
  },
  chipPurple: {
    backgroundColor: "#F5F3FF",
    borderColor: "rgba(216, 180, 254, 0.48)",
  },
  chipAmber: {
    backgroundColor: "#FFFCF5",
    borderColor: "rgba(253, 230, 138, 0.48)",
  },
  infoChipText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  chipTextPurple: {
    color: "#7C3AED",
  },
  chipTextAmber: {
    color: "#B45309",
  },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.48)",
  },
  alertIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.72)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.42)",
  },
  alertText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: colors.text,
    lineHeight: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  sectionCount: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.48)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  sectionCountText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#7C3AED",
  },
  list: {
    gap: layout.cardGap,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radii.card,
    padding: 14,
    paddingLeft: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.32)",
    ...shadows.card,
  },
  rowUrgent: {
    borderColor: "rgba(253, 230, 138, 0.55)",
  },
  rowAccentBar: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: "#F59E0B",
  },
  scoreRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    backgroundColor: "rgba(255,255,255,0.72)",
  },
  rowPhotoWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.36)",
    flexShrink: 0,
  },
  rowPhoto: {
    width: "100%",
    height: "100%",
    backgroundColor: colors.mintSoft,
  },
  scorePill: {
    borderRadius: radii.badge,
    borderWidth: 1.5,
    paddingHorizontal: 7,
    paddingVertical: 2,
    backgroundColor: "rgba(255,255,255,0.72)",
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
    flexWrap: "wrap",
  },
  rowTreeId: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  urgentBadge: {
    borderRadius: radii.badge,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.48)",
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
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  phasePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(245, 243, 255, 0.82)",
    borderRadius: radii.badge,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.36)",
  },
  rowPhase: {
    fontSize: 10,
    fontWeight: "700",
    color: "#7C3AED",
  },
  rowWindow: {
    fontSize: 11,
    color: colors.textMuted,
  },
  rowChevronWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: "rgba(245, 243, 255, 0.82)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.32)",
  },
  emptyWrap: {
    alignItems: "center",
    paddingVertical: 36,
    gap: 10,
    paddingHorizontal: 24,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.42)",
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.72)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.36)",
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 18,
  },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.button,
    backgroundColor: "#7C3AED",
  },
  retryBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.surface,
  },
  cropLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radii.card,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.48)",
    ...shadows.badge,
  },
  cropIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.42)",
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
    gap: 10,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.42)",
    marginBottom: 16,
  },
  footerIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.72)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.36)",
  },
  footerText: {
    flex: 1,
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
