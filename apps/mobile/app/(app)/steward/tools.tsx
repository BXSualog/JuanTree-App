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
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { STEWARD_QUICK_ACTIONS } from "../../../constants/stewardOps";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import {
  api,
  toMapPin,
  type ApiFieldTask,
  type ApiStewardAssignment,
  type ApiWeather,
} from "../../../lib/api";
import { getCurrentCoords } from "../../../lib/location";
import { navigateForOpenTask } from "../../../lib/stewardNavigation";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

interface OpenTaskItem {
  key: string;
  plotId: string;
  plotName: string;
  task: ApiFieldTask;
}

function taskIcon(type: ApiFieldTask["type"]): IoniconName {
  if (type === "MEASURE") return "resize-outline";
  if (type === "AT_RISK") return "warning-outline";
  return "checkmark-circle-outline";
}

function flattenOpenTasks(assignments: ApiStewardAssignment[], limit = 5): OpenTaskItem[] {
  const items: OpenTaskItem[] = [];
  for (const assignment of assignments) {
    for (const task of assignment.tasks) {
      if (task.count > 0) {
        items.push({
          key: `${assignment.plotId}-${task.id}`,
          plotId: assignment.plotId,
          plotName: assignment.plotName,
          task,
        });
      }
    }
  }
  items.sort((a, b) => Number(b.task.urgent) - Number(a.task.urgent));
  return items.slice(0, limit);
}

function countOpenTasks(assignments: ApiStewardAssignment[]): number {
  return assignments.reduce(
    (sum, assignment) => sum + assignment.tasks.filter((task) => task.count > 0).length,
    0,
  );
}

export default function StewardToolsScreen() {
  const { accessToken } = useAuth();
  const [assignments, setAssignments] = useState<ApiStewardAssignment[]>([]);
  const [summary, setSummary] = useState({
    plotCount: 0,
    overdueVisits: 0,
    totalTrees: 0,
    totalNeedingMeasurement: 0,
    overallCompletionPercent: 100,
  });
  const [atRiskCount, setAtRiskCount] = useState(0);
  const [urgentCount, setUrgentCount] = useState(0);
  const [weather, setWeather] = useState<ApiWeather | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const openTasks = useMemo(() => flattenOpenTasks(assignments), [assignments]);
  const openTaskCount = useMemo(() => countOpenTasks(assignments), [assignments]);

  const loadData = useCallback(async () => {
    if (!accessToken) {
      setAssignments([]);
      setSummary({
        plotCount: 0,
        overdueVisits: 0,
        totalTrees: 0,
        totalNeedingMeasurement: 0,
        overallCompletionPercent: 100,
      });
      setAtRiskCount(0);
      setUrgentCount(0);
      setWeather(null);
      setLoading(false);
      return;
    }

    try {
      const coords = await getCurrentCoords();
      const [assignmentData, mapData, weatherData, inoculationData] = await Promise.all([
        api.getStewardAssignments(accessToken),
        api.getTreeMap(accessToken).catch(() => ({ trees: [], plots: [] })),
        api.getWeather(accessToken, coords ?? undefined).catch(() => null),
        api.getInoculationCandidates(accessToken).catch(() => ({ trees: [], urgentCount: 0 })),
      ]);
      setAssignments(assignmentData.assignments);
      setSummary(assignmentData.summary);
      setUrgentCount(inoculationData.urgentCount);
      setAtRiskCount(
        mapData.trees
          .map(toMapPin)
          .filter((tree) => tree.status === "AT_RISK" || tree.status === "DEAD").length,
      );
      setWeather(weatherData);
    } catch {
      setAssignments([]);
      setSummary({
        plotCount: 0,
        overdueVisits: 0,
        totalTrees: 0,
        totalNeedingMeasurement: 0,
        overallCompletionPercent: 100,
      });
      setAtRiskCount(0);
      setUrgentCount(0);
      setWeather(null);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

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

  function openField(plotId?: string) {
    router.push({
      pathname: "/(app)/steward/field",
      params: plotId ? { plotId } : {},
    });
  }

  const opsStatusText = useMemo(() => {
    const parts: string[] = [];
    parts.push(`${openTaskCount} open task${openTaskCount === 1 ? "" : "s"}`);
    parts.push(`${atRiskCount} intensive care`);
    parts.push(weather ? `${weather.temperature}°C` : "—°C");
    return parts.join(" · ");
  }, [openTaskCount, atRiskCount, weather]);

  const showAlerts =
    urgentCount > 0 || summary.overdueVisits > 0 || summary.totalNeedingMeasurement > 0;

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        <ScreenHeader
          title="Field toolkit"
          subtitle="Quick actions, alerts, and references"
          profileRoute="/(app)/steward/profile"
        />

        <View style={styles.content}>
          {loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : assignments.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Ionicons name="construct-outline" size={40} color={colors.sage} />
              <Text style={styles.emptyTitle}>No plot assignments yet</Text>
              <Text style={styles.emptyText}>
                Once a plot is assigned, field alerts and quick actions will appear here.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.opsBar}>
                <Ionicons name="pulse-outline" size={14} color={colors.primary} />
                <Text style={styles.opsBarText}>{opsStatusText}</Text>
              </View>

              {showAlerts ? (
                <View style={styles.alertStack}>
                  {urgentCount > 0 ? (
                    <Pressable
                      style={({ pressed }) => [styles.alertBanner, styles.alertInoculation, pressed && styles.pressed]}
                      onPress={() => router.push("/(app)/inoculation-ai")}
                      accessibilityRole="button"
                      accessibilityLabel="View inoculation alerts"
                    >
                      <Ionicons name="time-outline" size={16} color={colors.monitoring} />
                      <Text style={styles.alertText}>
                        {urgentCount} Aquilaria tree{urgentCount === 1 ? "" : "s"} in inoculation window
                      </Text>
                      <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                    </Pressable>
                  ) : null}

                  {summary.overdueVisits > 0 ? (
                    <Pressable
                      style={({ pressed }) => [styles.alertBanner, styles.alertOverdue, pressed && styles.pressed]}
                      onPress={() => openField()}
                      accessibilityRole="button"
                      accessibilityLabel="View overdue visits"
                    >
                      <Ionicons name="calendar-outline" size={16} color={colors.atRisk} />
                      <Text style={styles.alertText}>
                        {summary.overdueVisits} overdue visit{summary.overdueVisits === 1 ? "" : "s"}
                      </Text>
                      <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                    </Pressable>
                  ) : null}

                  {summary.totalNeedingMeasurement > 0 ? (
                    <Pressable
                      style={({ pressed }) => [styles.alertBanner, styles.alertMeasure, pressed && styles.pressed]}
                      onPress={() => openField()}
                      accessibilityRole="button"
                      accessibilityLabel="View trees needing measurement"
                    >
                      <Ionicons name="resize-outline" size={16} color={colors.primary} />
                      <Text style={styles.alertText}>
                        {summary.totalNeedingMeasurement} tree
                        {summary.totalNeedingMeasurement === 1 ? "" : "s"} need measurement
                      </Text>
                      <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              <Text style={styles.sectionLabel}>QUICK ACTIONS</Text>
              <View style={styles.quickGrid}>
                {STEWARD_QUICK_ACTIONS.map((action) => (
                  <Pressable
                    key={action.label}
                    style={({ pressed }) => [styles.quickTile, pressed && styles.pressed]}
                    onPress={() =>
                      router.push(action.route as Parameters<typeof router.push>[0])
                    }
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                  >
                    <View style={[styles.quickIconBg, { backgroundColor: action.tint }]}>
                      <Ionicons name={action.icon} size={22} color={action.iconColor} />
                    </View>
                    <Text style={styles.quickLabel}>{action.label}</Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Open tasks</Text>
                <Pressable onPress={() => openField()} accessibilityRole="button">
                  <Text style={styles.sectionLink}>View all</Text>
                </Pressable>
              </View>

              <View style={styles.tasksCard}>
                {openTasks.length === 0 ? (
                  <Text style={styles.tasksEmpty}>All caught up — no open tasks right now.</Text>
                ) : (
                  openTasks.map((item, index) => (
                    <OpenTaskRow
                      key={item.key}
                      item={item}
                      isLast={index === openTasks.length - 1}
                      onPress={() => navigateForOpenTask(item.task, item.plotId)}
                    />
                  ))
                )}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function OpenTaskRow({
  item,
  isLast,
  onPress,
}: {
  item: OpenTaskItem;
  isLast: boolean;
  onPress: () => void;
}) {
  const { task, plotName } = item;
  const done = task.type === "HEALTH_CHECK";

  return (
    <Pressable
      style={({ pressed }) => [
        styles.taskRow,
        done && styles.taskRowDone,
        !isLast && styles.taskRowBorder,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${task.label} at ${plotName}, ${task.count} trees`}
    >
      <View
        style={[
          styles.taskIcon,
          done ? styles.taskIconDone : task.urgent ? styles.taskIconUrgent : styles.taskIconDefault,
        ]}
      >
        <Ionicons
          name={taskIcon(task.type)}
          size={16}
          color={done ? colors.healthy : task.urgent ? colors.atRisk : colors.primary}
        />
      </View>
      <View style={styles.taskBody}>
        <Text style={styles.taskLabel}>{task.label}</Text>
        <Text style={styles.taskMeta}>
          {plotName} · {task.count} tree{task.count === 1 ? "" : "s"}
        </Text>
      </View>
      {task.urgent && task.count > 0 ? (
        <View style={styles.urgentBadge}>
          <Text style={styles.urgentBadgeText}>Urgent</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: layout.screenPaddingBottom + 88,
  },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 4,
    gap: 12,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  loadingWrap: { paddingVertical: 48, alignItems: "center" },
  emptyWrap: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  emptyTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: "center", lineHeight: 20 },
  opsBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.mintSoft,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  opsBarText: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.text },
  alertStack: { gap: 8 },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  alertInoculation: { backgroundColor: "#FBF0CE" },
  alertOverdue: { backgroundColor: "#FDECEC" },
  alertMeasure: { backgroundColor: colors.mintSoft },
  alertText: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.text },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: colors.text },
  sectionLink: { fontSize: 13, fontWeight: "700", color: colors.primary },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  quickTile: {
    width: "47.8%",
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    alignItems: "flex-start",
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 88,
    ...shadows.badge,
  },
  quickIconBg: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: { fontSize: 14, fontWeight: "800", color: colors.text },
  tasksCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  tasksEmpty: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 18,
    padding: 14,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  taskRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  taskRowDone: { opacity: 0.72 },
  taskIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  taskIconDefault: { backgroundColor: colors.mintSoft },
  taskIconUrgent: { backgroundColor: "#FDECEC" },
  taskIconDone: { backgroundColor: "#E8F5E9" },
  taskBody: { flex: 1, gap: 2 },
  taskLabel: { fontSize: 14, fontWeight: "700", color: colors.text },
  taskMeta: { fontSize: 12, fontWeight: "500", color: colors.textMuted },
  urgentBadge: {
    backgroundColor: "#FDECEC",
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  urgentBadgeText: { fontSize: 10, fontWeight: "800", color: colors.atRisk },
});
