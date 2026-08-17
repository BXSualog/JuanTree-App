import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { TreeMapPreview } from "../../../components/map/TreeMapPreview";
import type { PlotMapArea, TreeMapPin } from "../../../components/map/types";
import { buildPlotAreas } from "../../../components/map/utils";
import { ScreenLayout } from "../../../components/ScreenLayout";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import {
  api,
  toMapPin,
  type ApiStewardAssignment,
  type ApiWeather,
  type ApiWorkSummary,
} from "../../../lib/api";
import { getCurrentCoords } from "../../../lib/location";
import { getOfflineQueueCount, getLastSyncedAt } from "../../../lib/offlineVisitQueue";
import { syncOfflineVisits } from "../../../lib/offlineSync";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

function getClimateIcon(weather: ApiWeather | null): IoniconName {
  const icon = weather?.hourly[0]?.icon;
  if (icon === "rainy-outline") return "rainy";
  if (icon === "cloud-outline") return "cloud";
  if (icon === "partly-sunny-outline") return "partly-sunny";
  return "sunny";
}

function WorkStat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.workStat}>
      <Text style={styles.workStatValue}>{value}</Text>
      <Text style={styles.workStatLabel}>{label}</Text>
    </View>
  );
}

function StatTile({
  tint,
  icon,
  color,
  label,
  value,
  onPress,
}: {
  tint: string;
  icon: IoniconName;
  color: string;
  label: string;
  value: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.statChip, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${value} ${label.toLowerCase()}`}
    >
      <View style={[styles.chipIcon, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={[styles.chipValue, { color }]}>{value}</Text>
      <Text style={styles.chipLabel}>{label}</Text>
    </Pressable>
  );
}

export default function StewardHomeScreen() {
  const { user, accessToken } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [assignments, setAssignments] = useState<ApiStewardAssignment[]>([]);
  const [summary, setSummary] = useState({ plotCount: 0, overdueVisits: 0 });
  const [weather, setWeather] = useState<ApiWeather | null>(null);
  const [mapTrees, setMapTrees] = useState<TreeMapPin[]>([]);
  const [mapAreas, setMapAreas] = useState<PlotMapArea[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [workSummary, setWorkSummary] = useState<ApiWorkSummary | null>(null);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  async function loadData() {
    if (!accessToken) return;
    try {
      const coords = await getCurrentCoords();
      const [assignmentData, weatherData, mapData, messageData, workData, queueCount, syncedAt] =
        await Promise.all([
        api.getStewardAssignments(accessToken),
        api.getWeather(accessToken, coords ?? undefined).catch(() => null),
        api.getTreeMap(accessToken).catch(() => ({ trees: [], plots: [] })),
        api.getStewardMessageThreads(accessToken).catch(() => ({ threads: [] })),
        api.getStewardWorkSummary(accessToken).catch(() => null),
        getOfflineQueueCount(),
        getLastSyncedAt(),
      ]);
      setAssignments(assignmentData.assignments);
      setSummary(assignmentData.summary);
      setWeather(weatherData);
      setMapTrees(mapData.trees.map(toMapPin));
      setMapAreas(buildPlotAreas(mapData.plots));
      setUnreadMessages(
        messageData.threads.reduce((sum, t) => sum + (t.unreadCount ?? 0), 0),
      );
      setWorkSummary(workData?.summary ?? null);
      setOfflineQueueCount(queueCount);
      setLastSyncedAt(syncedAt);
    } catch {
      setAssignments([]);
      setSummary({ plotCount: 0, overdueVisits: 0 });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    if (!accessToken) return;
    syncOfflineVisits(accessToken)
      .then(({ synced }) => {
        if (synced > 0) loadData();
      })
      .catch(() => undefined);
  }, [accessToken]);

  async function handleSyncNow() {
    if (!accessToken || syncing) return;
    setSyncing(true);
    try {
      await syncOfflineVisits(accessToken);
      await loadData();
    } finally {
      setSyncing(false);
    }
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  const firstName = user?.fullName?.split(" ")[0] ?? "Steward";
  const climateIcon = useMemo(() => getClimateIcon(weather), [weather]);

  const treesToMeasure = useMemo(
    () => assignments.reduce((sum, a) => sum + a.treesNeedingMeasurement, 0),
    [assignments],
  );

  const atRiskCount = useMemo(
    () => mapTrees.filter((t) => t.status === "AT_RISK" || t.status === "DEAD").length,
    [mapTrees],
  );

  const priorityAssignments = useMemo(
    () =>
      [...assignments]
        .sort((a, b) => b.treesNeedingMeasurement - a.treesNeedingMeasurement)
        .slice(0, 3),
    [assignments],
  );

  const greetingSub = useMemo(() => {
    if (loading) return "Loading your field assignments…";
    if (summary.plotCount === 0) return "No plot assignments yet.";
    if (treesToMeasure > 0) {
      return `${treesToMeasure} tree${treesToMeasure === 1 ? "" : "s"} need measurement across ${summary.plotCount} plot${summary.plotCount === 1 ? "" : "s"}.`;
    }
    if (summary.overdueVisits > 0) {
      return `${summary.overdueVisits} overdue visit${summary.overdueVisits === 1 ? "" : "s"} — catch up today.`;
    }
    const status = weather?.status?.toLowerCase() ?? "";
    if (status.includes("rain") || status.includes("storm")) {
      return "Heavy rain expected — plan indoor measurements.";
    }
    return "All assigned trees are up to date.";
  }, [loading, summary, treesToMeasure, weather]);

  return (
    <ScreenLayout
      showBrand
      showNotifications
      showProfile
      profileRoute="/(app)/steward/profile"
      scrollable
      contentStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      <Text style={styles.greeting}>
        {getGreeting()}, <Text style={styles.greetingName}>{firstName}</Text>
      </Text>
      <Text style={styles.greetingSub}>{greetingSub}</Text>

      <View style={styles.chipRow}>
        <StatTile
          tint={colors.mintSoft}
          icon="grid-outline"
          color={colors.primary}
          label="Plots"
          value={summary.plotCount}
          onPress={() => router.push("/(app)/steward/field")}
        />
        <StatTile
          tint="#FBF0CE"
          icon="resize-outline"
          color={colors.monitoring}
          label="To measure"
          value={treesToMeasure}
          onPress={() =>
            router.push({
              pathname: "/(app)/steward/field",
              params: { filter: "needs-work" },
            })
          }
        />
        <StatTile
          tint="#FDECEC"
          icon="alert-circle-outline"
          color={colors.atRisk}
          label="Intensive Care"
          value={atRiskCount}
          onPress={() =>
            router.push({
              pathname: "/(app)/steward/map",
              params: { statusFilter: "AT_RISK" },
            })
          }
        />
        <StatTile
          tint="#E8EFFD"
          icon="chatbubble-outline"
          color="#1D4ED8"
          label="Unread"
          value={unreadMessages}
          onPress={() => router.push("/(app)/steward/messages")}
        />
      </View>

      <View style={styles.climateCard}>
        <Text style={styles.sectionLabel}>LOCALIZED CLIMATE</Text>
        {weather?.location ? (
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={14} color={colors.primaryLight} />
            <Text style={styles.locationText}>{weather.location}</Text>
          </View>
        ) : null}
        <View style={styles.climateMain}>
          <View>
            <Text style={styles.climateTemp}>{weather ? `${weather.temperature}°C` : "—"}</Text>
            <View style={styles.climateStatusRow}>
              <View style={styles.statusDot} />
              <Text style={styles.climateStatus}>
                {weather?.status ?? (loading ? "Loading weather..." : "Weather unavailable")}
              </Text>
            </View>
            {weather?.elevation != null ? (
              <View style={styles.elevChip}>
                <Ionicons name="arrow-up-outline" size={10} color={colors.primaryLight} />
                <Text style={styles.elevChipText}>{weather.elevation} m</Text>
                <View style={styles.elevDivider} />
                <Text style={styles.elevChipLabel}>elevation</Text>
              </View>
            ) : null}
          </View>
          <Ionicons name={climateIcon} size={44} color="#F4B942" />
        </View>
        {weather ? (
          <View style={styles.hourlyRow}>
            {weather.hourly.map((slot) => (
              <View key={slot.time} style={styles.hourlySlot}>
                <Text style={styles.hourlyTime}>{slot.time}</Text>
                <Ionicons name={slot.icon as IoniconName} size={22} color={colors.textMuted} />
                <Text style={styles.hourlyTemp}>{slot.temp}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {priorityAssignments.length > 0 ? (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Today&apos;s priorities</Text>
            <Pressable onPress={() => router.push("/(app)/steward/field")}>
              <Text style={styles.sectionLink}>View all</Text>
            </Pressable>
          </View>
          {priorityAssignments.map((assignment) => (
            <Pressable
              key={assignment.id}
              style={({ pressed }) => [styles.priorityCard, pressed && styles.pressed]}
              onPress={() =>
                router.push({
                  pathname: "/(app)/steward/map",
                  params: { plotId: assignment.plotId, viewMode: "area" },
                })
              }
            >
              <View style={styles.priorityIcon}>
                <Ionicons name="location" size={16} color={colors.primary} />
              </View>
              <View style={styles.priorityBody}>
                <Text style={styles.priorityPlot}>{assignment.plotName}</Text>
                <Text style={styles.priorityMeta}>
                  {assignment.treesNeedingMeasurement > 0
                    ? `${assignment.treesNeedingMeasurement} tree${assignment.treesNeedingMeasurement === 1 ? "" : "s"} need measurement`
                    : `${assignment.treeCount} tree${assignment.treeCount === 1 ? "" : "s"} up to date`}
                </Text>
              </View>
              {assignment.treesNeedingMeasurement > 0 ? (
                <View style={styles.priorityBadge}>
                  <Text style={styles.priorityBadgeText}>{assignment.treesNeedingMeasurement}</Text>
                </View>
              ) : (
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              )}
            </Pressable>
          ))}
        </>
      ) : null}

      {workSummary ? (
        <View style={styles.workCard}>
          <Text style={styles.sectionLabel}>THIS WEEK</Text>
          <View style={styles.workRow}>
            <WorkStat label="Visits" value={workSummary.visitsThisWeek} />
            <WorkStat label="Measured" value={workSummary.treesMeasuredThisWeek} />
            <WorkStat label="Pending sync" value={workSummary.pendingSyncCount + offlineQueueCount} />
          </View>
          <View style={styles.workLinks}>
            <Pressable onPress={() => router.push("/(app)/steward/visits")}>
              <Text style={styles.sectionLink}>Visit history</Text>
            </Pressable>
            <Pressable onPress={() => router.push("/(app)/steward/trees")}>
              <Text style={styles.sectionLink}>Browse trees</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {unreadMessages > 0 ? (
        <Pressable
          style={({ pressed }) => [styles.messageChip, pressed && styles.pressed]}
          onPress={() => router.push("/(app)/steward/messages")}
        >
          <View style={[styles.chipIcon, { backgroundColor: "#E8EFFD" }]}>
            <Ionicons name="chatbubble-outline" size={18} color="#1D4ED8" />
          </View>
          <Text style={styles.messageChipLabel}>
            {unreadMessages} investor{unreadMessages === 1 ? "" : "s"} waiting for updates
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </Pressable>
      ) : null}

      <View style={styles.mapHeader}>
        <Text style={styles.mapTitle}>Assigned plots</Text>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/(app)/steward/map",
              params: { viewMode: "area" },
            })
          }
        >
          <Text style={styles.mapLink}>View full map</Text>
        </Pressable>
      </View>
      <Pressable
        onPress={() =>
          router.push({
            pathname: "/(app)/steward/map",
            params: { viewMode: "area" },
          })
        }
      >
        {mapTrees.length > 0 ? (
          <TreeMapPreview trees={mapTrees} areas={mapAreas} viewMode="area" height={180} />
        ) : (
          <View style={styles.mapEmpty}>
            {loading ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <>
                <Ionicons name="map-outline" size={36} color={colors.sage} />
                <Text style={styles.mapEmptyText}>Assigned plots will appear on the map</Text>
              </>
            )}
          </View>
        )}
      </Pressable>

      <Pressable style={styles.syncCard} onPress={handleSyncNow}>
        <View style={styles.syncIcon}>
          <Ionicons
            name={offlineQueueCount > 0 ? "cloud-upload-outline" : "cloud-done-outline"}
            size={20}
            color={colors.primary}
          />
        </View>
        <View style={styles.syncBody}>
          <Text style={styles.syncTitle}>
            {offlineQueueCount > 0 ? `${offlineQueueCount} visit${offlineQueueCount === 1 ? "" : "s"} queued` : "Offline-ready"}
          </Text>
          <Text style={styles.syncMeta}>
            {syncing
              ? "Syncing queued visits…"
              : lastSyncedAt
                ? `Last synced ${new Date(lastSyncedAt).toLocaleString()}`
                : "Tap to sync queued visits when online."}
          </Text>
        </View>
        {offlineQueueCount > 0 ? (
          syncing ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Ionicons name="refresh-outline" size={18} color={colors.primary} />
          )
        ) : null}
      </Pressable>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 4 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  greeting: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  greetingName: { color: colors.primaryDark },
  greetingSub: {
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 20,
    marginBottom: 18,
  },
  chipRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 18,
  },
  statChip: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  chipIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  chipValue: { fontSize: 18, fontWeight: "800" },
  chipLabel: { fontSize: 10, fontWeight: "600", color: colors.textMuted, textAlign: "center" },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.primaryLight,
    letterSpacing: 1,
    marginBottom: 8,
  },
  climateCard: {
    backgroundColor: colors.primaryDark,
    borderRadius: radii.input,
    padding: 18,
    marginBottom: 18,
    ...shadows.card,
  },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 10 },
  locationText: { fontSize: 12, fontWeight: "600", color: "rgba(255,255,255,0.75)" },
  climateMain: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  climateTemp: { fontSize: 36, fontWeight: "800", color: colors.surface },
  climateStatusRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.sage },
  climateStatus: { fontSize: 13, fontWeight: "600", color: "rgba(255,255,255,0.8)" },
  elevChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 8,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.badge,
  },
  elevChipText: { fontSize: 11, fontWeight: "700", color: colors.sage },
  elevDivider: { width: 1, height: 10, backgroundColor: "rgba(255,255,255,0.25)" },
  elevChipLabel: { fontSize: 10, color: "rgba(255,255,255,0.55)" },
  hourlyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.12)",
    paddingTop: 12,
  },
  hourlySlot: { alignItems: "center", gap: 4 },
  hourlyTime: { fontSize: 10, fontWeight: "600", color: "rgba(255,255,255,0.55)" },
  hourlyTemp: { fontSize: 11, fontWeight: "700", color: colors.surface },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: colors.text },
  sectionLink: { fontSize: 13, fontWeight: "600", color: colors.primary },
  priorityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    marginBottom: layout.cardGap,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  priorityIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  priorityBody: { flex: 1 },
  priorityPlot: { fontSize: 15, fontWeight: "700", color: colors.text },
  priorityMeta: { fontSize: 13, color: colors.textMuted, marginTop: 3 },
  priorityBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.monitoring,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  priorityBadgeText: { fontSize: 12, fontWeight: "800", color: colors.surface },
  messageChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  messageChipLabel: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.text },
  mapHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  mapTitle: { fontSize: 16, fontWeight: "800", color: colors.text },
  mapLink: { fontSize: 13, fontWeight: "600", color: colors.primary },
  mapEmpty: {
    height: 180,
    borderRadius: radii.input,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginBottom: 18,
  },
  mapEmptyText: { fontSize: 13, color: colors.textMuted, textAlign: "center", paddingHorizontal: 24 },
  workCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  workRow: { flexDirection: "row", justifyContent: "space-around", marginTop: 8 },
  workStat: { alignItems: "center", gap: 4 },
  workStatValue: { fontSize: 22, fontWeight: "800", color: colors.text },
  workStatLabel: { fontSize: 11, fontWeight: "600", color: colors.textMuted },
  workLinks: { flexDirection: "row", justifyContent: "space-between", marginTop: 12 },
  syncCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 16,
    marginTop: 18,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  syncIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  syncBody: { flex: 1 },
  syncTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  syncMeta: { fontSize: 13, color: colors.textMuted, marginTop: 4, lineHeight: 18 },
});
