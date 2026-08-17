import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ComponentProps } from "react";
import { TreeMapPreview } from "../../components/map/TreeMapPreview";
import type { PlotMapArea, TreeMapPin } from "../../components/map/types";
import { buildPlotAreas } from "../../components/map/utils";
import { getFieldTipOfDay } from "../../constants/plantDoctorTips";
import { getRandomTriviaFact } from "../../constants/plantDoctorTrivia";
import { TreeTriviaCard } from "../../components/TreeTriviaCard";
import { shadows } from "../../constants/shadows";
import { colors, layout, radii } from "../../constants/theme";
import { getUrgentCount } from "../../constants/inoculationAI";
import { getUserInoculationUrgentCount } from "../../lib/inoculationUserTrees";
import { FIELD_TOOLS } from "../../constants/fieldTools";
import { QuickToolTile } from "../../components/tools/QuickToolTile";
import { useAuth } from "../../contexts/AuthContext";
import { useLogoutConfirm } from "../../hooks/useLogoutConfirm";
import { api, toMapPin, type ApiWeather } from "../../lib/api";
import type { ScanHealthStatus } from "../../lib/ai";
import { getCurrentCoords } from "../../lib/location";
import {
  formatRelativeScanTime,
  HEALTH_CHIP,
  loadScanHistory,
  mergeServerScans,
  type ScanHistoryEntry,
} from "../../lib/scanHistory";
import { fetchMyScans } from "../../lib/plantDoctorApi";
import { getOfflineScanQueueCount } from "../../lib/offlineScanQueue";
import { syncOfflineScans } from "../../lib/offlineScanSync";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

const RECENT_SCAN_LIMIT = 3;

export default function PlantDoctorScreen() {
  const insets = useSafeAreaInsets();
  const { user, accessToken, redeemInvestorCode } = useAuth();
  const { showLogoutConfirm, logoutModal } = useLogoutConfirm();
  const [mapTrees, setMapTrees] = useState<TreeMapPin[]>([]);
  const [mapAreas, setMapAreas] = useState<PlotMapArea[]>([]);
  const [mapLoading, setMapLoading] = useState(false);
  const [weather, setWeather] = useState<ApiWeather | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [recentScans, setRecentScans] = useState<ScanHistoryEntry[]>([]);
  const [totalScanCount, setTotalScanCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [investorCode, setInvestorCode] = useState("");
  const [redeemLoading, setRedeemLoading] = useState(false);
  const [redeemError, setRedeemError] = useState("");
  const [offlineScanCount, setOfflineScanCount] = useState(0);
  const [scanSyncing, setScanSyncing] = useState(false);
  const [userInoculationUrgentCount, setUserInoculationUrgentCount] = useState(0);

  const isRegularUser = user?.role === "USER";
  const showGroveMap = user?.role === "INVESTOR" || user?.role === "STEWARD";
  const urgentCount = isRegularUser
    ? userInoculationUrgentCount
    : getUrgentCount();
  const fieldTip = useMemo(() => getFieldTipOfDay(), []);
  const [trivia, setTrivia] = useState(() => getRandomTriviaFact());

  const loadHubData = useCallback(async () => {
    const local = await loadScanHistory();
    if (accessToken) {
      const server = await fetchMyScans();
      const merged = server.length > 0 ? await mergeServerScans(server) : local;
      setTotalScanCount(merged.length);
      setRecentScans(merged.slice(0, RECENT_SCAN_LIMIT));
      setUserInoculationUrgentCount(getUserInoculationUrgentCount(merged));
    } else {
      setTotalScanCount(local.length);
      setRecentScans(local.slice(0, RECENT_SCAN_LIMIT));
      setUserInoculationUrgentCount(getUserInoculationUrgentCount(local));
    }

    const queued = await getOfflineScanQueueCount();
    setOfflineScanCount(queued);

    if (!accessToken) {
      setWeather(null);
      setWeatherLoading(false);
      return;
    }

    setWeatherLoading(true);
    try {
      const coords = await getCurrentCoords();
      const weatherData = await api
        .getWeather(accessToken, coords ?? undefined)
        .catch(() => null);
      setWeather(weatherData);
    } finally {
      setWeatherLoading(false);
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      loadHubData();
    }, [loadHubData]),
  );

  async function loadGroveMap() {
    if (!accessToken || !showGroveMap) return;
    setMapLoading(true);
    try {
      const data = await api.getTreeMap(accessToken);
      setMapTrees(data.trees.map(toMapPin));
      setMapAreas(buildPlotAreas(data.plots));
    } catch {
      setMapTrees([]);
      setMapAreas([]);
    } finally {
      setMapLoading(false);
    }
  }

  useEffect(() => {
    if (!accessToken || !showGroveMap) {
      setMapTrees([]);
      setMapAreas([]);
      setMapLoading(false);
      return;
    }

    loadGroveMap();
  }, [accessToken, showGroveMap]);

  async function onRefresh() {
    setRefreshing(true);
    setTrivia((prev) => getRandomTriviaFact(prev.id));
    await Promise.all([
      loadHubData(),
      showGroveMap && accessToken ? loadGroveMap() : Promise.resolve(),
    ]);
    setRefreshing(false);
  }

  function shuffleTrivia() {
    setTrivia((prev) => getRandomTriviaFact(prev.id));
  }

  async function handleScanSyncNow() {
    if (offlineScanCount === 0) return;
    setScanSyncing(true);
    try {
      const result = await syncOfflineScans();
      await loadHubData();
      if (result.synced > 0 || result.failed > 0) {
        Alert.alert(
          "Scan sync",
          result.synced > 0
            ? `${result.synced} scan${result.synced === 1 ? "" : "s"} synced.${result.failed > 0 ? ` ${result.failed} failed.` : ""}`
            : `${result.failed} scan${result.failed === 1 ? "" : "s"} could not sync.`,
        );
      }
    } finally {
      setScanSyncing(false);
    }
  }

  const groveStats = useMemo(() => {
    const total = mapTrees.length;
    const plotCount = mapAreas.length;
    if (total === 0) {
      return {
        totalTrees: 0,
        plotCount,
        healthyCount: 0,
        monitoringCount: 0,
        atRiskCount: 0,
        healthyPct: 0,
        monitoringPct: 0,
        atRiskPct: 0,
      };
    }
    const healthyCount = mapTrees.filter((t) => t.status === "HEALTHY").length;
    const monitoringCount = mapTrees.filter((t) => t.status === "MONITORING").length;
    const atRiskCount = mapTrees.filter(
      (t) => t.status === "AT_RISK" || t.status === "DEAD",
    ).length;
    return {
      totalTrees: total,
      plotCount,
      healthyCount,
      monitoringCount,
      atRiskCount,
      healthyPct: Math.round((healthyCount / total) * 100),
      monitoringPct: Math.round((monitoringCount / total) * 100),
      atRiskPct: Math.round((atRiskCount / total) * 100),
    };
  }, [mapTrees, mapAreas]);

  const mapRoute =
    user?.role === "STEWARD" ? "/(app)/steward/map" : "/(app)/investor/map";

  async function handleRedeemCode() {
    setRedeemError("");
    const code = investorCode.trim();
    if (!code) {
      setRedeemError("Enter your co-planter access code");
      return;
    }

    setRedeemLoading(true);
    try {
      await redeemInvestorCode(code);
      setInvestorCode("");
      router.replace("/(app)/investor/home");
    } catch (e) {
      setRedeemError(e instanceof Error ? e.message : "Could not redeem code");
    } finally {
      setRedeemLoading(false);
    }
  }

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = user?.fullName?.trim().split(/\s+/)[0] ?? "Doctor";

  const weatherIcon = useMemo((): IoniconName => {
    const icon = weather?.hourly[0]?.icon;
    if (icon === "rainy-outline") return "rainy";
    if (icon === "cloud-outline") return "cloud";
    if (icon === "partly-sunny-outline") return "partly-sunny";
    return "sunny";
  }, [weather]);

  const weatherTheme = useMemo(() => {
    switch (weatherIcon) {
      case "rainy":
        return {
          card: ["#EFF6FF", "#DBEAFE"] as const,
          icon: ["#BFDBFE", "#93C5FD"] as const,
          border: "rgba(59, 130, 246, 0.38)",
          accent: "#0284C7",
        };
      case "cloud":
        return {
          card: ["#F8FAFC", "#E2E8F0"] as const,
          icon: ["#E2E8F0", "#CBD5E1"] as const,
          border: "rgba(100, 116, 139, 0.32)",
          accent: "#475569",
        };
      case "partly-sunny":
        return {
          card: ["#FFFBEB", "#FEF3C7"] as const,
          icon: ["#FDE68A", "#FCD34D"] as const,
          border: "rgba(251, 191, 36, 0.42)",
          accent: "#D97706",
        };
      default:
        return {
          card: ["#FFF7ED", "#FFEDD5"] as const,
          icon: ["#FED7AA", "#FDBA74"] as const,
          border: "rgba(251, 146, 60, 0.38)",
          accent: "#EA580C",
        };
    }
  }, [weatherIcon]);

  const heroSubcopy = useMemo(() => {
    const status = weather?.status?.toLowerCase() ?? "";
    const icon = weather?.hourly[0]?.icon ?? "";
    if (icon.includes("rain") || status.includes("rain") || status.includes("drizzle")) {
      return "Overcast light is fine for leaf photos.";
    }
    if (status.includes("cloud")) {
      return "Soft cloud cover helps capture true leaf color.";
    }
    return "Identify species and check health in seconds.";
  }, [weather]);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["#F7FCF8", colors.background, "#EFF6FF"]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.bgDecor} pointerEvents="none">
        <View style={[styles.bgOrb, styles.bgOrbTop]} />
        <View style={[styles.bgOrb, styles.bgOrbBottom]} />
      </View>

      <LinearGradient
        colors={[colors.primaryDark, "#234A38", colors.primaryDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.headerNav,
          { paddingTop: insets.top + layout.headerPaddingTop },
        ]}
      >
        <View style={styles.headerDecor} pointerEvents="none">
          <View style={styles.headerOrb} />
        </View>
        <View style={styles.headerRow}>
          {isRegularUser ? (
            <Pressable
              onPress={showLogoutConfirm}
              style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Log out"
            >
              <Ionicons name="log-out-outline" size={20} color={colors.surface} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="chevron-back" size={22} color={colors.surface} />
            </Pressable>
          )}

          <View style={styles.headerCenter}>
            <View style={styles.headerTitleRow}>
              <Ionicons name="medkit" size={18} color={colors.sage} />
              <Text style={styles.headerTitle}>Plant Doctor</Text>
            </View>
            <Text style={styles.headerGreeting}>
              {greeting}, {firstName}
            </Text>
          </View>

          <View style={styles.headerBtnSpacer} />
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + (isRegularUser ? 32 : 24) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.statsRow}>
          <HubStatPill
            icon="scan-outline"
            value={String(totalScanCount)}
            label="Recent"
            colors={["#F3FAF6", "#E4F3EA"]}
            accent={colors.primary}
            border="rgba(183, 228, 199, 0.52)"
          />
          <HubStatPill
            icon="cloud-offline-outline"
            value={String(offlineScanCount)}
            label="Queued"
            colors={["#F4FAFF", "#E0F2FE"]}
            accent="#0284C7"
            border="rgba(186, 230, 253, 0.5)"
          />
          <HubStatPill
            icon="flask-outline"
            value={String(urgentCount)}
            label="Urgent"
            colors={["#FFFCF5", "#FEF3C7"]}
            accent="#B45309"
            border="rgba(253, 230, 138, 0.48)"
          />
        </View>

        <LinearGradient
          colors={[...weatherTheme.card]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.weatherStrip, { borderColor: weatherTheme.border }]}
        >
          <LinearGradient
            colors={[...weatherTheme.icon]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.weatherIconWrap, { borderColor: weatherTheme.border }]}
          >
            {weatherLoading ? (
              <ActivityIndicator size="small" color={weatherTheme.accent} />
            ) : (
              <Ionicons name={weatherIcon} size={18} color={weatherTheme.accent} />
            )}
          </LinearGradient>
          <View style={styles.weatherBody}>
            <Text style={[styles.weatherTemp, { color: weatherTheme.accent }]}>
              {weather ? `${weather.temperature}°C` : "—"}
            </Text>
            <Text style={styles.weatherMeta} numberOfLines={1}>
              {weatherLoading
                ? "Loading weather…"
                : weather
                  ? `${weather.location ?? "Philippines"} · ${weather.status}`
                  : "Weather unavailable"}
            </Text>
          </View>
          {weather && !weatherLoading ? (
            <View style={[styles.weatherBadge, { borderColor: weatherTheme.border }]}>
              <Text style={[styles.weatherBadgeText, { color: weatherTheme.accent }]}>
                Field
              </Text>
            </View>
          ) : null}
        </LinearGradient>

        <Pressable
          style={({ pressed }) => [pressed && styles.pressed]}
          onPress={handleScanSyncNow}
          accessibilityRole="button"
          accessibilityLabel={
            offlineScanCount > 0 ? "Sync queued scans" : "Offline scan status"
          }
        >
          <LinearGradient
            colors={
              offlineScanCount > 0
                ? (["#FFFCF5", "#FDE68A"] as const)
                : (["#F5F3FF", "#E9D5FF"] as const)
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.syncCard,
              {
                borderColor:
                  offlineScanCount > 0
                    ? "rgba(253, 230, 138, 0.55)"
                    : "rgba(216, 180, 254, 0.5)",
              },
            ]}
          >
            <LinearGradient
              colors={
                offlineScanCount > 0
                  ? (["#FFFFFF", "#FEF3C7"] as const)
                  : (["#FFFFFF", "#F3E8FF"] as const)
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.syncIcon,
                {
                  borderColor:
                    offlineScanCount > 0
                      ? "rgba(253, 230, 138, 0.48)"
                      : "rgba(216, 180, 254, 0.42)",
                },
              ]}
            >
              <Ionicons
                name={offlineScanCount > 0 ? "cloud-upload-outline" : "cloud-done-outline"}
                size={20}
                color={offlineScanCount > 0 ? "#B45309" : "#7C3AED"}
              />
            </LinearGradient>
            <View style={styles.syncBody}>
              <Text
                style={[
                  styles.syncTitle,
                  { color: offlineScanCount > 0 ? "#92400E" : "#5B21B6" },
                ]}
              >
                {offlineScanCount > 0
                  ? `${offlineScanCount} scan${offlineScanCount === 1 ? "" : "s"} queued`
                  : "Scans offline-ready"}
              </Text>
              <Text style={styles.syncMeta}>
                {scanSyncing
                  ? "Syncing queued scans…"
                  : offlineScanCount > 0
                    ? "Tap to analyze and upload when online."
                    : "Scans queue automatically when AI is unreachable."}
              </Text>
            </View>
            {offlineScanCount > 0 ? (
              scanSyncing ? (
                <ActivityIndicator color="#B45309" />
              ) : (
                <View style={styles.syncActionChip}>
                  <Ionicons name="refresh-outline" size={14} color="#B45309" />
                  <Text style={styles.syncActionText}>Sync</Text>
                </View>
              )
            ) : (
              <View style={[styles.syncStatusChip, { borderColor: "rgba(216, 180, 254, 0.42)" }]}>
                <Ionicons name="checkmark-circle" size={14} color="#7C3AED" />
                <Text style={styles.syncStatusText}>Ready</Text>
              </View>
            )}
          </LinearGradient>
        </Pressable>

        <TreeTriviaCard fact={trivia} onShuffle={shuffleTrivia} />

        <Pressable
          style={({ pressed }) => [styles.heroCardOuter, pressed && styles.pressed]}
          onPress={() => router.push("/(app)/tree-check")}
          accessibilityRole="button"
          accessibilityLabel="Dr. Juan"
        >
          <LinearGradient
            colors={["#EAF7EF", "#E8F0FF", "#FFF0E3"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroDecor} pointerEvents="none">
              <View style={[styles.heroOrb, styles.heroOrbMint]} />
              <View style={[styles.heroOrb, styles.heroOrbPeach]} />
            </View>
            <View style={styles.heroLeft}>
              <View style={styles.heroTitleRow}>
                <Text style={styles.heroTitle}>Dr. Juan</Text>
                <View style={styles.heroPill}>
                  <Ionicons name="sparkles" size={10} color="#7C3AED" />
                  <Text style={styles.heroPillText}>AI</Text>
                </View>
              </View>
              <Text style={styles.heroSub}>{heroSubcopy}</Text>
            </View>
            <LinearGradient
              colors={["#DDD6FE", "#A78BFA"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroBtnOuter}
            >
              <View style={styles.heroBtn}>
                <Ionicons name="medkit" size={22} color="#6D28D9" />
              </View>
            </LinearGradient>
          </LinearGradient>
        </Pressable>

        {urgentCount > 0 ? (
          <Pressable
            style={({ pressed }) => [pressed && styles.pressed]}
            onPress={() => router.push("/(app)/inoculation-ai")}
            accessibilityRole="button"
            accessibilityLabel="View inoculation alerts"
          >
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
                {urgentCount} Aquilaria tree{urgentCount === 1 ? "" : "s"} in inoculation
                window
              </Text>
              <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
            </LinearGradient>
          </Pressable>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.toolsSectionTitle}>Field tools</Text>
          <Text style={styles.toolsSectionSub}>Tap a module to open</Text>
        </View>

        <View style={styles.toolGrid}>
          {FIELD_TOOLS.map((tool) => (
            <QuickToolTile
              key={tool.label}
              tool={{
                ...tool,
                badge:
                  tool.route === "/(app)/inoculation-ai" && urgentCount > 0
                    ? urgentCount
                    : tool.badge,
              }}
              onPress={() =>
                tool.route
                  ? router.push(tool.route as Parameters<typeof router.push>[0])
                  : undefined
              }
            />
          ))}
        </View>

        {/* Grove Health Map — investors and stewards only */}
        {showGroveMap ? (
          <Pressable
            style={({ pressed }) => [pressed && styles.pressed]}
            onPress={() =>
              router.push({
                pathname: mapRoute,
                params: { viewMode: "area" },
              } as Parameters<typeof router.push>[0])
            }
            accessibilityRole="button"
            accessibilityLabel="View grove health map"
          >
            <LinearGradient
              colors={["#FFFFFF", "#F3FAF6"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.groveCard}
            >
            <View style={styles.groveCardHeader}>
              <View>
                <Text style={styles.groveEyebrow}>Grove map</Text>
                <Text style={styles.groveSubtitle}>
                  {mapLoading
                    ? "Loading grove data…"
                    : groveStats.totalTrees > 0
                      ? `${groveStats.totalTrees} tree${groveStats.totalTrees === 1 ? "" : "s"} across ${groveStats.plotCount} plot${groveStats.plotCount === 1 ? "" : "s"}`
                      : "No trees mapped yet"}
                </Text>
              </View>
              <View style={styles.groveHeaderBadge}>
                <Ionicons name="map" size={15} color={colors.primary} />
              </View>
            </View>

            <View style={styles.groveMapWrap}>
              {mapLoading ? (
                <View style={styles.groveMapPlaceholder}>
                  <ActivityIndicator color={colors.primary} />
                  <Text style={styles.groveMapLoadingText}>Fetching locations…</Text>
                </View>
              ) : mapTrees.length > 0 ? (
                <>
                  <TreeMapPreview
                    trees={mapTrees}
                    areas={mapAreas}
                    viewMode="area"
                    height={140}
                    flat
                  />
                </>
              ) : (
                <View style={styles.groveMapPlaceholder}>
                  <View style={styles.groveEmptyIconWrap}>
                    <Ionicons name="map-outline" size={26} color={colors.primary} />
                  </View>
                  <Text style={styles.groveMapEmptyTitle}>No trees mapped</Text>
                </View>
              )}
            </View>

            <View style={styles.groveStatsPanel}>
              <View style={styles.groveHealthTrack}>
                {mapLoading || groveStats.totalTrees === 0 ? (
                  <View style={[styles.groveHealthSeg, { flex: 1, backgroundColor: colors.border }]} />
                ) : (
                  <>
                    {groveStats.healthyCount > 0 && (
                      <View
                        style={[
                          styles.groveHealthSeg,
                          { flex: groveStats.healthyCount, backgroundColor: colors.healthy },
                        ]}
                      />
                    )}
                    {groveStats.monitoringCount > 0 && (
                      <View
                        style={[
                          styles.groveHealthSeg,
                          { flex: groveStats.monitoringCount, backgroundColor: colors.monitoring },
                        ]}
                      />
                    )}
                    {groveStats.atRiskCount > 0 && (
                      <View
                        style={[
                          styles.groveHealthSeg,
                          { flex: groveStats.atRiskCount, backgroundColor: colors.atRisk },
                        ]}
                      />
                    )}
                  </>
                )}
              </View>

              <View style={styles.groveLegend}>
                <GroveLegendItem
                  color={colors.healthy}
                  label="Healthy"
                  count={mapLoading ? "—" : groveStats.healthyCount}
                  pct={mapLoading ? "—" : `${groveStats.healthyPct}%`}
                />
                <GroveLegendItem
                  color={colors.monitoring}
                  label="Due Care"
                  count={mapLoading ? "—" : groveStats.monitoringCount}
                  pct={mapLoading ? "—" : `${groveStats.monitoringPct}%`}
                />
                <GroveLegendItem
                  color={colors.atRisk}
                  label="Intensive Care"
                  count={mapLoading ? "—" : groveStats.atRiskCount}
                  pct={mapLoading ? "—" : `${groveStats.atRiskPct}%`}
                />
              </View>
            </View>
            </LinearGradient>
          </Pressable>
        ) : null}

        <LinearGradient
          colors={["#FFFFFF", "#F3FAF6", "#EEF4FF"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.sectionCard}
        >
          <View style={styles.recentHeader}>
            <View style={styles.recentHeaderLeft}>
              <LinearGradient
                colors={["#D1FAE5", "#A7F3D0"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.recentHeaderIcon}
              >
                <Ionicons name="time-outline" size={16} color={colors.primary} />
              </LinearGradient>
              <View style={styles.recentHeaderText}>
                <Text style={styles.sectionTitle}>Recent scans</Text>
                <Text style={styles.recentHeaderSub}>
                  {totalScanCount === 0
                    ? "Your latest Dr. Juan results"
                    : totalScanCount > RECENT_SCAN_LIMIT
                      ? `Showing ${RECENT_SCAN_LIMIT} of ${totalScanCount}`
                      : `${totalScanCount} scan${totalScanCount === 1 ? "" : "s"}`}
                </Text>
              </View>
            </View>
          </View>

          {recentScans.length === 0 ? (
            <Pressable
              style={({ pressed }) => [pressed && styles.pressed]}
              onPress={() => router.push("/(app)/tree-check")}
              accessibilityRole="button"
              accessibilityLabel="Start your first scan"
            >
              <LinearGradient
                colors={["#F8FCFA", "#EFF6FF"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.recentEmptyCard}
              >
                <LinearGradient
                  colors={["#DDD6FE", "#A78BFA"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.recentEmptyIconOuter}
                >
                  <View style={styles.recentEmptyIconInner}>
                    <Ionicons name="scan-outline" size={22} color="#6D28D9" />
                  </View>
                </LinearGradient>
                <View style={styles.recentEmptyBody}>
                  <Text style={styles.recentEmptyTitle}>No scans yet</Text>
                  <Text style={styles.recentEmptySub}>
                    Run Dr. Juan on a leaf photo to see species, health score, and
                    symptoms here.
                  </Text>
                </View>
                <View style={styles.recentEmptyCta}>
                  <Ionicons name="medkit" size={14} color="#6D28D9" />
                </View>
              </LinearGradient>
            </Pressable>
          ) : (
            <View style={styles.recentList}>
              {recentScans.map((scan) => (
                <RecentScanRow key={scan.id} scan={scan} />
              ))}

              {totalScanCount > RECENT_SCAN_LIMIT ? (
                <Pressable
                  style={({ pressed }) => [pressed && styles.pressed]}
                  onPress={() => router.push("/(app)/scan-history")}
                  accessibilityRole="button"
                  accessibilityLabel="See all scans"
                >
                  <LinearGradient
                    colors={["#F3FAF6", "#E4F3EA"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.seeAllScansBtn}
                  >
                    <View style={styles.seeAllScansLeft}>
                      <Ionicons name="layers-outline" size={16} color={colors.primary} />
                      <Text style={styles.seeAllScansText}>See all scans</Text>
                    </View>
                    <View style={styles.seeAllScansRight}>
                      <Text style={styles.seeAllScansCount}>{totalScanCount} total</Text>
                      <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                    </View>
                  </LinearGradient>
                </Pressable>
              ) : null}
            </View>
          )}
        </LinearGradient>

        <LinearGradient
          colors={["#FFFBF5", "#FDF6EA", "#F5F8FC"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.tipCard}
        >
          <View style={styles.tipDecor} pointerEvents="none">
            <View style={[styles.tipOrb, styles.tipOrbAmber]} />
            <View style={[styles.tipOrb, styles.tipOrbSky]} />
          </View>
          <LinearGradient
            colors={["#F5E6C8", "#EDD9B5"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.tipIconOuter}
          >
            <View style={styles.tipIconWrap}>
              <Ionicons name="bulb-outline" size={16} color="#A67C3D" />
            </View>
          </LinearGradient>
          <View style={styles.tipBody}>
            <View style={styles.tipLabelRow}>
              <Text style={styles.tipLabel}>Field tip</Text>
              <View style={styles.tipLabelDot} />
            </View>
            <Text style={styles.tipText}>{fieldTip}</Text>
          </View>
        </LinearGradient>

        <LinearGradient
          colors={["#F3FAF6", "#E8F5EC"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.footerNote}
        >
          <View style={styles.footerIconWrap}>
            <Ionicons name="information-circle-outline" size={14} color={colors.primary} />
          </View>
          <Text style={styles.footerText}>
            AI diagnostics support — not replace — agronomist judgment.
          </Text>
        </LinearGradient>

        {isRegularUser ? (
          <LinearGradient
            colors={["#F2FAF5", "#EEF4FA", "#F5F2FA"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.investorAccessCard}
          >
            <View style={styles.investorDecor} pointerEvents="none">
              <View style={[styles.investorOrb, styles.investorOrbSage]} />
              <View style={[styles.investorOrb, styles.investorOrbViolet]} />
            </View>
            <View style={styles.investorAccessHeader}>
              <LinearGradient
                colors={["#D8EDE0", "#E4E0F2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.investorIconOuter}
              >
                <View style={styles.investorIconWrap}>
                  <Ionicons name="key-outline" size={15} color={colors.primaryLight} />
                </View>
              </LinearGradient>
              <View style={styles.investorAccessHeaderText}>
                <Text style={styles.investorAccessTitle}>Co-Planter access</Text>
                <Text style={styles.investorAccessSub}>
                  Unlock grove maps and portfolio tools
                </Text>
              </View>
            </View>
            <View style={styles.investorCodeRow}>
              <View style={styles.investorCodeInputWrap}>
                <TextInput
                  value={investorCode}
                  onChangeText={(text) => {
                    setInvestorCode(text);
                    if (redeemError) setRedeemError("");
                  }}
                  placeholder="Access code"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={styles.investorCodeInput}
                />
              </View>
              <Pressable
                style={({ pressed }) => [
                  styles.redeemBtnOuter,
                  pressed && styles.pressed,
                  redeemLoading && styles.redeemBtnDisabled,
                ]}
                onPress={handleRedeemCode}
                disabled={redeemLoading}
                accessibilityRole="button"
                accessibilityLabel="Redeem co-planter access code"
              >
                <LinearGradient
                  colors={["#A8D5BA", "#74C69D"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.redeemBtn}
                >
                  {redeemLoading ? (
                    <ActivityIndicator color={colors.surface} size="small" />
                  ) : (
                    <Text style={styles.redeemBtnText}>Activate</Text>
                  )}
                </LinearGradient>
              </Pressable>
            </View>
            {redeemError ? <Text style={styles.redeemError}>{redeemError}</Text> : null}
          </LinearGradient>
        ) : null}
      </ScrollView>
      {logoutModal}
    </View>
  );
}

function HubStatPill({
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

function getScanHealthTheme(status: ScanHealthStatus) {
  switch (status) {
    case "healthy":
      return {
        card: ["#FFFFFF", "#F0FDF4"] as const,
        accent: colors.healthy,
        border: "rgba(183, 228, 199, 0.48)",
        icon: "leaf" as IoniconName,
      };
    case "monitoring":
      return {
        card: ["#FFFFFF", "#FFFCF5"] as const,
        accent: colors.monitoring,
        border: "rgba(253, 230, 138, 0.48)",
        icon: "eye-outline" as IoniconName,
      };
    default:
      return {
        card: ["#FFFFFF", "#FFF5F5"] as const,
        accent: colors.atRisk,
        border: "rgba(254, 202, 202, 0.48)",
        icon: "warning-outline" as IoniconName,
      };
  }
}

function RecentScanRow({ scan }: { scan: ScanHistoryEntry }) {
  const chip = HEALTH_CHIP[scan.healthStatus];
  const theme = getScanHealthTheme(scan.healthStatus);
  const photoUri = scan.photoUri ?? scan.barkPhotoUri;

  return (
    <Pressable
      style={({ pressed }) => [pressed && styles.pressed]}
      onPress={() =>
        router.push({
          pathname: "/(app)/scan-result",
          params: { result: scan.resultJson },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`${scan.speciesName}, ${chip.label}, ${formatRelativeScanTime(scan.scannedAt)}`}
    >
      <LinearGradient
        colors={[...theme.card]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.scanCard, { borderColor: theme.border }]}
      >
        <View style={[styles.scanAccentBar, { backgroundColor: theme.accent }]} />

        {photoUri ? (
          <View style={styles.scanPhotoWrap}>
            <Image source={{ uri: photoUri }} style={styles.scanPhoto} resizeMode="cover" />
            <View style={[styles.scanPhotoBadge, { borderColor: theme.accent }]}>
              <Text style={[styles.scanPhotoBadgeText, { color: theme.accent }]}>
                {scan.healthScore}
              </Text>
            </View>
          </View>
        ) : (
          <View style={[styles.scanScoreRing, { borderColor: theme.accent }]}>
            <Text style={[styles.scanScoreValue, { color: theme.accent }]}>
              {scan.healthScore}
            </Text>
            <Text style={styles.scanScoreLabel}>score</Text>
          </View>
        )}

        <View style={styles.scanBody}>
          <View style={styles.scanTopRow}>
            <Text style={styles.scanSpecies} numberOfLines={1}>
              {scan.speciesName}
            </Text>
            <LinearGradient
              colors={[chip.bg, `${chip.bg}CC`]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.healthChip, { borderColor: `${chip.color}33` }]}
            >
              <Ionicons name={theme.icon} size={10} color={chip.color} />
              <Text style={[styles.healthChipText, { color: chip.color }]}>{chip.label}</Text>
            </LinearGradient>
          </View>

          <View style={styles.scanMetaRow}>
            <View style={styles.scanMetaItem}>
              <Ionicons name="time-outline" size={11} color={colors.textMuted} />
              <Text style={styles.scanTime}>{formatRelativeScanTime(scan.scannedAt)}</Text>
            </View>
            {scan.treeTag ? (
              <View style={styles.scanMetaItem}>
                <Ionicons name="pricetag-outline" size={11} color={colors.textMuted} />
                <Text style={styles.scanMetaText} numberOfLines={1}>
                  {scan.treeTag}
                </Text>
              </View>
            ) : null}
          </View>

          {scan.diseaseCount > 0 ? (
            <View style={styles.scanSymptomPill}>
              <Ionicons name="bug-outline" size={10} color="#B45309" />
              <Text style={styles.scanSymptomText}>
                {scan.diseaseCount} symptom{scan.diseaseCount === 1 ? "" : "s"} flagged
              </Text>
            </View>
          ) : (
            <View style={styles.scanSymptomPillClear}>
              <Ionicons name="checkmark-circle-outline" size={10} color={colors.primary} />
              <Text style={styles.scanSymptomTextClear}>No symptoms flagged</Text>
            </View>
          )}
        </View>

        <View style={[styles.scanChevronWrap, { backgroundColor: `${theme.accent}14` }]}>
          <Ionicons name="chevron-forward" size={16} color={theme.accent} />
        </View>
      </LinearGradient>
    </Pressable>
  );
}

function GroveLegendItem({
  color,
  label,
  count,
  pct,
}: {
  color: string;
  label: string;
  count: number | string;
  pct: string;
}) {
  return (
    <View style={styles.groveLegendItem}>
      <View style={styles.groveLegendTop}>
        <View style={[styles.groveLegendDot, { backgroundColor: color }]} />
        <Text style={styles.groveLegendLabel}>{label}</Text>
      </View>
      <Text style={styles.groveLegendCount}>{count}</Text>
      <Text style={[styles.groveLegendPct, { color }]}>{pct}</Text>
    </View>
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
    top: 100,
    right: -80,
    backgroundColor: "rgba(149, 213, 178, 0.1)",
  },
  bgOrbBottom: {
    width: 180,
    height: 180,
    bottom: 120,
    left: -70,
    backgroundColor: "rgba(56, 189, 248, 0.08)",
  },

  /* Header nav */
  headerNav: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: 14,
    borderBottomLeftRadius: radii.input,
    borderBottomRightRadius: radii.input,
    overflow: "hidden",
    ...shadows.badge,
  },
  headerDecor: {
    ...StyleSheet.absoluteFill,
  },
  headerOrb: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255,255,255,0.06)",
    top: -40,
    right: -20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.surface,
    letterSpacing: 0.1,
  },
  headerGreeting: {
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(255,255,255,0.72)",
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  headerBtnSpacer: {
    width: 36,
    height: 36,
  },

  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 14,
    gap: 12,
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

  weatherStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: radii.input,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    ...shadows.badge,
  },
  weatherIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  weatherBody: {
    flex: 1,
    gap: 2,
  },
  weatherTemp: {
    fontSize: 18,
    fontWeight: "800",
  },
  weatherMeta: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.textMuted,
  },
  weatherBadge: {
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
  },
  weatherBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  syncCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    ...shadows.badge,
  },
  syncIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    flexShrink: 0,
  },
  syncBody: {
    flex: 1,
    gap: 2,
  },
  syncTitle: {
    fontSize: 14,
    fontWeight: "800",
  },
  syncMeta: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  syncActionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.82)",
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.48)",
    flexShrink: 0,
  },
  syncActionText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#B45309",
  },
  syncStatusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.82)",
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    flexShrink: 0,
  },
  syncStatusText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#7C3AED",
  },

  heroCardOuter: {
    borderRadius: radii.input,
    overflow: "hidden",
    ...shadows.badge,
  },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.55)",
    overflow: "hidden",
  },
  heroDecor: {
    ...StyleSheet.absoluteFill,
  },
  heroOrb: {
    position: "absolute",
    borderRadius: 999,
  },
  heroOrbMint: {
    width: 72,
    height: 72,
    top: -20,
    right: 48,
    backgroundColor: "rgba(116, 198, 157, 0.22)",
  },
  heroOrbPeach: {
    width: 56,
    height: 56,
    bottom: -18,
    left: -12,
    backgroundColor: "rgba(251, 191, 36, 0.18)",
  },
  heroLeft: {
    flex: 1,
    gap: 4,
    zIndex: 1,
  },
  heroTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.primaryDark,
  },
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.82)",
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.28)",
  },
  heroPillText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#6D28D9",
    letterSpacing: 0.3,
  },
  heroSub: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 16,
  },
  heroBtnOuter: {
    width: 48,
    height: 48,
    borderRadius: 16,
    padding: 2,
    zIndex: 1,
  },
  heroBtn: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },

  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: radii.input,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
    gap: 2,
    marginTop: 2,
  },
  toolsSectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  toolsSectionSub: {
    fontSize: 11,
    color: colors.textMuted,
  },

  sectionCard: {
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.42)",
    ...shadows.badge,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
    marginBottom: 0,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },

  recentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 12,
  },
  recentHeaderLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  recentHeaderIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.45)",
  },
  recentHeaderText: {
    flex: 1,
    gap: 1,
  },
  recentHeaderSub: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
  },
  recentList: {
    gap: 10,
  },
  seeAllScansBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.48)",
    marginTop: 2,
  },
  seeAllScansLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  seeAllScansText: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.primary,
  },
  seeAllScansRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  seeAllScansCount: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textMuted,
  },
  recentEmptyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(186, 230, 253, 0.42)",
  },
  recentEmptyIconOuter: {
    width: 48,
    height: 48,
    borderRadius: 16,
    padding: 2,
    flexShrink: 0,
  },
  recentEmptyIconInner: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  recentEmptyBody: {
    flex: 1,
    gap: 4,
  },
  recentEmptyTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
  },
  recentEmptySub: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 16,
  },
  recentEmptyCta: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.82)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.28)",
    flexShrink: 0,
  },

  scanCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: radii.input,
    padding: 10,
    paddingLeft: 0,
    borderWidth: 1,
    overflow: "hidden",
    ...shadows.badge,
  },
  scanAccentBar: {
    width: 4,
    alignSelf: "stretch",
    borderTopLeftRadius: radii.input,
    borderBottomLeftRadius: radii.input,
    marginRight: 6,
  },
  scanPhotoWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    overflow: "hidden",
    position: "relative",
    flexShrink: 0,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.32)",
  },
  scanPhoto: {
    width: "100%",
    height: "100%",
  },
  scanPhotoBadge: {
    position: "absolute",
    bottom: 4,
    right: 4,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderWidth: 1,
  },
  scanPhotoBadgeText: {
    fontSize: 9,
    fontWeight: "800",
  },
  scanScoreRing: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.72)",
    flexShrink: 0,
  },
  scanScoreValue: {
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 17,
  },
  scanScoreLabel: {
    fontSize: 8,
    fontWeight: "700",
    color: colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  scanBody: {
    flex: 1,
    gap: 5,
    minWidth: 0,
  },
  scanTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  scanSpecies: {
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
  },
  scanMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  scanMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    maxWidth: "100%",
  },
  scanTime: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
  },
  scanMetaText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
    maxWidth: 88,
  },
  scanSymptomPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFFCF5",
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.42)",
  },
  scanSymptomText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#B45309",
  },
  scanSymptomPillClear: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.36)",
  },
  scanSymptomTextClear: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textMuted,
  },
  scanChevronWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  healthChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    flexShrink: 0,
  },
  healthChipText: {
    fontSize: 10,
    fontWeight: "800",
  },

  tipCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(237, 217, 181, 0.65)",
    overflow: "hidden",
    ...shadows.badge,
  },
  tipDecor: {
    ...StyleSheet.absoluteFill,
  },
  tipOrb: {
    position: "absolute",
    borderRadius: 999,
  },
  tipOrbAmber: {
    width: 64,
    height: 64,
    top: -18,
    right: -10,
    backgroundColor: "rgba(237, 217, 181, 0.22)",
  },
  tipOrbSky: {
    width: 48,
    height: 48,
    bottom: -12,
    left: 80,
    backgroundColor: "rgba(196, 214, 232, 0.18)",
  },
  tipIconOuter: {
    width: 38,
    height: 38,
    borderRadius: 13,
    padding: 2,
    zIndex: 1,
  },
  tipIconWrap: {
    flex: 1,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.82)",
    alignItems: "center",
    justifyContent: "center",
  },
  tipBody: {
    flex: 1,
    gap: 4,
    zIndex: 1,
  },
  tipLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tipLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#A67C3D",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  tipLabelDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#D4B483",
  },
  tipText: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.text,
    lineHeight: 17,
  },

  toolGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  toolTile: {
    width: "47.8%",
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    alignItems: "flex-start",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 132,
    ...shadows.badge,
  },
  toolIconWrap: {
    position: "relative",
  },
  toolIconBg: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  toolBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: colors.atRisk,
    borderRadius: radii.badge,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  toolBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: colors.surface,
  },
  toolLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
    lineHeight: 17,
  },
  toolDescription: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 15,
  },

  /* Grove Health Map */
  groveCard: {
    borderRadius: radii.input,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.42)",
    ...shadows.card,
  },
  groveCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 10,
    gap: 12,
  },
  groveEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    color: colors.textMuted,
    marginBottom: 2,
  },
  groveSubtitle: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  groveHeaderBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.mint,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.42)",
  },
  groveMapWrap: {
    position: "relative",
    marginHorizontal: 12,
    borderRadius: radii.input,
    overflow: "hidden",
  },
  groveMapPlaceholder: {
    height: 140,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 20,
  },
  groveMapLoadingText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textMuted,
  },
  groveEmptyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: colors.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  groveMapEmptyTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textMuted,
  },
  groveStatsPanel: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 10,
  },
  groveHealthTrack: {
    flexDirection: "row",
    height: 8,
    borderRadius: 999,
    overflow: "hidden",
    gap: 2,
    backgroundColor: colors.inputBg,
  },
  groveHealthSeg: {
    borderRadius: 999,
  },
  groveLegend: {
    flexDirection: "row",
    gap: 10,
  },
  groveLegendItem: {
    flex: 1,
    backgroundColor: colors.inputBg,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 1,
  },
  groveLegendTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 2,
  },
  groveLegendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  groveLegendLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textMuted,
    letterSpacing: 0.2,
  },
  groveLegendCount: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
    lineHeight: 20,
  },
  groveLegendPct: {
    fontSize: 11,
    fontWeight: "700",
  },

  investorAccessCard: {
    borderRadius: radii.input,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.55)",
    marginTop: 4,
    overflow: "hidden",
    ...shadows.badge,
  },
  investorDecor: {
    ...StyleSheet.absoluteFill,
  },
  investorOrb: {
    position: "absolute",
    borderRadius: 999,
  },
  investorOrbSage: {
    width: 70,
    height: 70,
    top: -22,
    right: -8,
    backgroundColor: "rgba(149, 213, 178, 0.16)",
  },
  investorOrbViolet: {
    width: 56,
    height: 56,
    bottom: -16,
    left: -10,
    backgroundColor: "rgba(196, 181, 253, 0.12)",
  },
  investorAccessHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    zIndex: 1,
  },
  investorIconOuter: {
    width: 36,
    height: 36,
    borderRadius: 12,
    padding: 2,
  },
  investorIconWrap: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.82)",
    alignItems: "center",
    justifyContent: "center",
  },
  investorAccessHeaderText: {
    flex: 1,
    gap: 2,
  },
  investorAccessTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
  },
  investorAccessSub: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 15,
  },
  investorCodeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    zIndex: 1,
  },
  investorCodeInputWrap: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.68)",
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.5)",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  investorCodeInput: {
    fontSize: 14,
    color: colors.text,
    letterSpacing: 0.5,
  },
  redeemError: {
    fontSize: 12,
    color: colors.danger,
    zIndex: 1,
  },
  redeemBtnOuter: {
    borderRadius: radii.input,
    overflow: "hidden",
    minWidth: 88,
  },
  redeemBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 88,
  },
  redeemBtnDisabled: {
    opacity: 0.7,
  },
  redeemBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.surface,
  },

  footerNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.42)",
  },
  footerIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.72)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.36)",
  },
  footerText: {
    flex: 1,
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
  },

  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
