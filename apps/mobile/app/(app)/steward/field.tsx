import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import TreeMap from "../../../components/map/TreeMap";
import type { PlotMapArea, TreeMapPin } from "../../../components/map/types";
import { buildPlotAreas } from "../../../components/map/utils";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import {
  api,
  toMapPin,
  type ApiFieldTask,
  type ApiInvestorFieldProgress,
  type ApiStewardAssignment,
} from "../../../lib/api";
import { navigateForFieldTask } from "../../../lib/stewardNavigation";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

function parsePlotId(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function parseFilter(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function progressColor(percent: number): string {
  if (percent >= 80) return colors.healthy;
  if (percent >= 50) return colors.monitoring;
  return colors.atRisk;
}

function taskIcon(type: ApiFieldTask["type"]): IoniconName {
  if (type === "MEASURE") return "resize-outline";
  if (type === "AT_RISK") return "warning-outline";
  return "checkmark-circle-outline";
}

function ProgressRing({ percent, size = 56 }: { percent: number; size?: number }) {
  const color = progressColor(percent);
  return (
    <View style={[styles.ringOuter, { width: size, height: size, borderRadius: size / 2, borderColor: color }]}>
      <Text style={[styles.ringPercent, { color }]}>{percent}%</Text>
    </View>
  );
}

function ProgressBar({ percent, label }: { percent: number; label?: string }) {
  const color = progressColor(percent);
  return (
    <View style={styles.progressWrap}>
      {label ? (
        <View style={styles.progressLabelRow}>
          <Text style={styles.progressLabel}>{label}</Text>
          <Text style={[styles.progressValue, { color }]}>{percent}%</Text>
        </View>
      ) : null}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${Math.min(100, Math.max(0, percent))}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function TaskRow({ task, plotId, onPress }: { task: ApiFieldTask; plotId: string; onPress?: () => void }) {
  const done = task.type === "HEALTH_CHECK";
  const actionable = task.count > 0 || task.type === "HEALTH_CHECK";

  const content = (
    <>
      <View style={[styles.taskIcon, done ? styles.taskIconDone : task.urgent ? styles.taskIconUrgent : styles.taskIconDefault]}>
        <Ionicons name={taskIcon(task.type)} size={16} color={done ? colors.healthy : task.urgent ? colors.atRisk : colors.primary} />
      </View>
      <View style={styles.taskBody}>
        <Text style={styles.taskLabel}>{task.label}</Text>
        {task.count > 0 ? (
          <Text style={styles.taskMeta}>{task.count} tree{task.count === 1 ? "" : "s"}</Text>
        ) : (
          <Text style={styles.taskMetaDone}>All caught up for now</Text>
        )}
      </View>
      {task.urgent && task.count > 0 ? (
        <View style={styles.urgentBadge}>
          <Text style={styles.urgentBadgeText}>Urgent</Text>
        </View>
      ) : null}
      {actionable ? <Ionicons name="chevron-forward" size={14} color={colors.textMuted} /> : null}
    </>
  );

  if (!actionable) {
    return <View style={[styles.taskRow, done && styles.taskRowDone]}>{content}</View>;
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.taskRow, done && styles.taskRowDone, pressed && { opacity: 0.85 }]}
      onPress={onPress ?? (() => navigateForFieldTask(task, plotId))}
    >
      {content}
    </Pressable>
  );
}

function InvestorCard({ investor, plotName }: { investor: ApiInvestorFieldProgress; plotName: string }) {
  const initials = investor.fullName
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const color = progressColor(investor.completionPercent);

  return (
    <View style={styles.investorCard}>
      <View style={styles.investorHeader}>
        <View style={styles.investorAvatar}>
          <Text style={styles.investorInitials}>{initials}</Text>
        </View>
        <View style={styles.investorInfo}>
          <Text style={styles.investorName}>{investor.fullName}</Text>
          <Text style={styles.investorPlot}>
            {plotName} · {investor.hectaresOwned.toFixed(2)} ha
          </Text>
        </View>
        <Text style={[styles.investorPercent, { color }]}>{investor.completionPercent}%</Text>
      </View>
      <ProgressBar percent={investor.completionPercent} label="Field work complete" />
    </View>
  );
}

export default function StewardFieldScreen() {
  const { accessToken } = useAuth();
  const { plotId: plotIdParam, filter: filterParam } = useLocalSearchParams<{ plotId?: string; filter?: string }>();
  const [assignments, setAssignments] = useState<ApiStewardAssignment[]>([]);
  const [summary, setSummary] = useState({
    plotCount: 0,
    overdueVisits: 0,
    totalTrees: 0,
    totalNeedingMeasurement: 0,
    overallCompletionPercent: 100,
  });
  const [trees, setTrees] = useState<TreeMapPin[]>([]);
  const [plotAreas, setPlotAreas] = useState<PlotMapArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    try {
      const [assignmentData, mapData] = await Promise.all([
        api.getStewardAssignments(accessToken),
        api.getTreeMap(accessToken),
      ]);
      setAssignments(assignmentData.assignments);
      setSummary(assignmentData.summary);
      setTrees(mapData.trees.map(toMapPin));
      setPlotAreas(buildPlotAreas(mapData.plots));
      setSelectedPlotId((current) => {
        const fromParam = parsePlotId(plotIdParam);
        if (fromParam && assignmentData.assignments.some((a) => a.plotId === fromParam)) {
          return fromParam;
        }
        const needsWork = parseFilter(filterParam) === "needs-work";
        if (needsWork) {
          const priority = [...assignmentData.assignments].sort(
            (a, b) => b.treesNeedingMeasurement - a.treesNeedingMeasurement,
          )[0];
          if (priority) return priority.plotId;
        }
        if (current && assignmentData.assignments.some((a) => a.plotId === current)) {
          return current;
        }
        return assignmentData.assignments[0]?.plotId ?? null;
      });
    } catch {
      setAssignments([]);
      setSummary({
        plotCount: 0,
        overdueVisits: 0,
        totalTrees: 0,
        totalNeedingMeasurement: 0,
        overallCompletionPercent: 100,
      });
      setTrees([]);
      setPlotAreas([]);
    } finally {
      setLoading(false);
    }
  }, [accessToken, plotIdParam, filterParam]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  const selectedAssignment = useMemo(
    () => assignments.find((a) => a.plotId === selectedPlotId) ?? null,
    [assignments, selectedPlotId],
  );

  const selectedPlotArea = useMemo(
    () => plotAreas.find((area) => area.id === selectedPlotId) ?? null,
    [plotAreas, selectedPlotId],
  );

  const plotTrees = useMemo(
    () => (selectedPlotId ? trees.filter((tree) => tree.plotId === selectedPlotId) : []),
    [trees, selectedPlotId],
  );

  const plotAreasForMap = useMemo(
    () => (selectedPlotArea ? [selectedPlotArea] : []),
    [selectedPlotArea],
  );

  const mapCenter = useMemo(() => {
    if (plotTrees.length > 0) {
      const lat = plotTrees.reduce((sum, t) => sum + t.lat, 0) / plotTrees.length;
      const lng = plotTrees.reduce((sum, t) => sum + t.lng, 0) / plotTrees.length;
      return { lat, lng };
    }
    if (selectedPlotArea) {
      return { lat: selectedPlotArea.centerLat, lng: selectedPlotArea.centerLng };
    }
    return undefined;
  }, [plotTrees, selectedPlotArea]);

  function selectPlot(plotId: string) {
    setSelectedPlotId(plotId);
  }

  function openAddTree() {
    router.push({
      pathname: "/(app)/steward/add-tree",
      params: selectedPlotId ? { plotId: selectedPlotId } : {},
    });
  }

  function handleTreePinPress(treeId: string) {
    router.push({
      pathname: "/(app)/quick-visit",
      params: { plotId: selectedPlotId ?? "", treeId },
    });
  }

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Field work"
        subtitle="Tasks, investor progress, and tree mapping"
        profileRoute="/(app)/steward/profile"
      />
      <View style={styles.quickLinks}>
        <Pressable style={styles.quickLink} onPress={() => router.push("/(app)/steward/visits")}>
          <Text style={styles.quickLinkText}>My visits</Text>
        </Pressable>
        <Pressable style={styles.quickLink} onPress={() => router.push("/(app)/steward/trees")}>
          <Text style={styles.quickLinkText}>Browse trees</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : assignments.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="map-outline" size={40} color={colors.sage} />
          <Text style={styles.emptyTitle}>No plot assignments yet</Text>
          <Text style={styles.emptyText}>Once a plot is assigned, field tasks and mapping will appear here.</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
        >
          <View style={styles.heroCard}>
            <View style={styles.heroLeft}>
              <Text style={styles.heroEyebrow}>OVERALL FIELD WORK</Text>
              <Text style={styles.heroTitle}>
                {summary.totalNeedingMeasurement > 0
                  ? `${summary.totalNeedingMeasurement} tree${summary.totalNeedingMeasurement === 1 ? "" : "s"} still need work`
                  : "All assigned trees are up to date"}
              </Text>
              <Text style={styles.heroMeta}>
                {summary.plotCount} plot{summary.plotCount === 1 ? "" : "s"} · {summary.totalTrees} trees tracked
              </Text>
            </View>
            <ProgressRing percent={summary.overallCompletionPercent} />
          </View>

          <Text style={styles.sectionLabel}>ASSIGNED PLOTS</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.plotRow}>
            {assignments.map((assignment) => {
              const active = assignment.plotId === selectedPlotId;
              const pctColor = progressColor(assignment.completionPercent);
              return (
                <Pressable
                  key={assignment.id}
                  style={[styles.plotChip, active && styles.plotChipActive]}
                  onPress={() => selectPlot(assignment.plotId)}
                >
                  <View style={styles.plotChipTop}>
                    <Text style={[styles.plotChipText, active && styles.plotChipTextActive]} numberOfLines={1}>
                      {assignment.plotName}
                    </Text>
                    <View style={[styles.plotPctBadge, { backgroundColor: active ? "rgba(255,255,255,0.2)" : `${pctColor}22` }]}>
                      <Text style={[styles.plotPctText, { color: active ? colors.surface : pctColor }]}>
                        {assignment.completionPercent}%
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.plotChipMeta, active && styles.plotChipMetaActive]}>
                    {assignment.tasks.filter((t) => t.count > 0).length > 0
                      ? `${assignment.tasks.filter((t) => t.count > 0).length} open task${assignment.tasks.filter((t) => t.count > 0).length === 1 ? "" : "s"}`
                      : "Up to date"}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {selectedAssignment ? (
            <>
              <View style={styles.plotSummaryCard}>
                <View style={styles.plotSummaryHeader}>
                  <View>
                    <Text style={styles.plotSummaryName}>{selectedAssignment.plotName}</Text>
                    <Text style={styles.plotSummaryMeta}>
                      {selectedAssignment.treesMeasured} of {selectedAssignment.treeCount} trees measured
                    </Text>
                  </View>
                  <ProgressRing percent={selectedAssignment.completionPercent} size={48} />
                </View>
                <ProgressBar percent={selectedAssignment.completionPercent} />
              </View>

              <Text style={styles.sectionLabel}>NEEDED TASKS</Text>
              <View style={styles.tasksCard}>
                {selectedAssignment.tasks.map((task) => (
                  <TaskRow key={task.id} task={task} plotId={selectedAssignment.plotId} />
                ))}
              </View>

              {selectedAssignment.investors.length > 0 ? (
                <>
                  <Text style={styles.sectionLabel}>CO-PLANTER PROGRESS</Text>
                  <Text style={styles.sectionHint}>
                    Completion reflects measurement and health work on this plot.
                  </Text>
                  {selectedAssignment.investors.map((investor) => (
                    <InvestorCard
                      key={`${selectedAssignment.plotId}-${investor.id}`}
                      investor={investor}
                      plotName={selectedAssignment.plotName}
                    />
                  ))}
                </>
              ) : (
                <View style={styles.noInvestorsCard}>
                  <Ionicons name="people-outline" size={20} color={colors.textMuted} />
                  <Text style={styles.noInvestorsText}>No co-planters linked to this plot yet.</Text>
                </View>
              )}

              <View style={styles.mapSectionHeader}>
                <Text style={styles.sectionLabel}>PLOT MAP</Text>
                <Pressable style={styles.addTreeLink} onPress={openAddTree}>
                  <Ionicons name="add-circle-outline" size={16} color={colors.primary} />
                  <Text style={styles.addTreeLinkText}>Add tree</Text>
                </Pressable>
              </View>
              <View style={styles.mapWrap}>
                <TreeMap
                  trees={plotTrees}
                  areas={plotAreasForMap}
                  viewMode="tree"
                  initialCenter={mapCenter}
                  initialZoom={16}
                  onSelect={(sel) => {
                    if (sel.type === "tree") handleTreePinPress(sel.tree.id);
                  }}
                />
              </View>
            </>
          ) : null}
        </ScrollView>
      )}

      {!loading && assignments.length > 0 ? (
        <Pressable style={styles.fab} onPress={openAddTree}>
          <Ionicons name="add" size={22} color="#fff" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  quickLinks: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: 8,
  },
  quickLink: {
    backgroundColor: colors.mintSoft,
    borderRadius: radii.badge,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  quickLinkText: { fontSize: 12, fontWeight: "700", color: colors.primary },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.screenPaddingBottom + 72,
  },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 28,
  },
  emptyTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: "center", lineHeight: 20 },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    backgroundColor: colors.primaryDark,
    borderRadius: radii.input,
    padding: 18,
    marginBottom: 18,
    ...shadows.card,
  },
  heroLeft: { flex: 1 },
  heroEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    color: "rgba(255,255,255,0.55)",
    letterSpacing: 1,
    marginBottom: 6,
  },
  heroTitle: { fontSize: 16, fontWeight: "800", color: colors.surface, lineHeight: 22 },
  heroMeta: { fontSize: 12, color: "rgba(255,255,255,0.7)", marginTop: 6 },
  ringOuter: {
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  ringPercent: { fontSize: 13, fontWeight: "800" },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  sectionHint: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: -4,
    marginBottom: 10,
    lineHeight: 17,
  },
  plotRow: { gap: 10, paddingBottom: 16 },
  plotChip: {
    width: 156,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  plotChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  plotChipTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  plotChipText: { flex: 1, fontSize: 14, fontWeight: "700", color: colors.text },
  plotChipTextActive: { color: colors.surface },
  plotPctBadge: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 3 },
  plotPctText: { fontSize: 11, fontWeight: "800" },
  plotChipMeta: { fontSize: 11, fontWeight: "600", color: colors.textMuted, marginTop: 6 },
  plotChipMetaActive: { color: "rgba(255,255,255,0.8)" },
  plotSummaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  plotSummaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  plotSummaryName: { fontSize: 17, fontWeight: "800", color: colors.text },
  plotSummaryMeta: { fontSize: 13, color: colors.textMuted, marginTop: 3 },
  progressWrap: { gap: 6 },
  progressLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  progressLabel: { fontSize: 11, fontWeight: "600", color: colors.textMuted },
  progressValue: { fontSize: 12, fontWeight: "800" },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: 4 },
  tasksCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 4,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  taskRowDone: { borderBottomWidth: 0 },
  taskIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  taskIconDefault: { backgroundColor: colors.mintSoft },
  taskIconUrgent: { backgroundColor: "#FDECEC" },
  taskIconDone: { backgroundColor: "#E9F7EC" },
  taskBody: { flex: 1 },
  taskLabel: { fontSize: 14, fontWeight: "700", color: colors.text },
  taskMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  taskMetaDone: { fontSize: 12, color: colors.healthy, marginTop: 2, fontWeight: "600" },
  urgentBadge: {
    backgroundColor: "#FDECEC",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  urgentBadgeText: { fontSize: 10, fontWeight: "800", color: colors.atRisk },
  investorCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  investorHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  investorAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  investorInitials: { fontSize: 13, fontWeight: "800", color: colors.primaryDark },
  investorInfo: { flex: 1 },
  investorName: { fontSize: 14, fontWeight: "700", color: colors.text },
  investorPlot: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  investorPercent: { fontSize: 16, fontWeight: "800" },
  noInvestorsCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noInvestorsText: { fontSize: 13, color: colors.textMuted },
  mapSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  addTreeLink: { flexDirection: "row", alignItems: "center", gap: 4 },
  addTreeLinkText: { fontSize: 13, fontWeight: "700", color: colors.primary },
  mapWrap: {
    height: 260,
    borderRadius: radii.input,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
    ...shadows.card,
  },
  fab: {
    position: "absolute",
    right: layout.screenPaddingX,
    bottom: layout.screenPaddingBottom,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.button,
  },
});
