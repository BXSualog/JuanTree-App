import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
      setRecentScans(merged.slice(0, 3));
      setUserInoculationUrgentCount(getUserInoculationUrgentCount(merged));
    } else {
      setRecentScans(local.slice(0, 3));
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
      setRedeemError("Enter your investor access code");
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
      <View
        style={[
          styles.headerNav,
          { paddingTop: insets.top + layout.headerPaddingTop },
        ]}
      >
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
      </View>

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
        <View style={styles.weatherStrip}>
          <View style={styles.weatherIconWrap}>
            {weatherLoading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name={weatherIcon} size={18} color={colors.primary} />
            )}
          </View>
          <View style={styles.weatherBody}>
            <Text style={styles.weatherTemp}>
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
        </View>

        <Pressable style={styles.syncCard} onPress={handleScanSyncNow}>
          <View style={styles.syncIcon}>
            <Ionicons
              name={offlineScanCount > 0 ? "cloud-upload-outline" : "cloud-done-outline"}
              size={20}
              color={colors.primary}
            />
          </View>
          <View style={styles.syncBody}>
            <Text style={styles.syncTitle}>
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
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Ionicons name="refresh-outline" size={18} color={colors.primary} />
            )
          ) : null}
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
            style={({ pressed }) => [styles.alertBanner, pressed && styles.pressed]}
            onPress={() => router.push("/(app)/inoculation-ai")}
            accessibilityRole="button"
            accessibilityLabel="View inoculation alerts"
          >
            <Ionicons name="time-outline" size={16} color={colors.monitoring} />
            <Text style={styles.alertText}>
              {urgentCount} Aquilaria tree{urgentCount === 1 ? "" : "s"} in inoculation
              window
            </Text>
            <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
          </Pressable>
        ) : null}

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
            style={({ pressed }) => [
              styles.groveCard,
              pressed && styles.pressed,
            ]}
            onPress={() =>
              router.push({
                pathname: mapRoute,
                params: { viewMode: "area" },
              } as Parameters<typeof router.push>[0])
            }
            accessibilityRole="button"
            accessibilityLabel="View grove health map"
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
                  label="Monitor"
                  count={mapLoading ? "—" : groveStats.monitoringCount}
                  pct={mapLoading ? "—" : `${groveStats.monitoringPct}%`}
                />
                <GroveLegendItem
                  color={colors.atRisk}
                  label="At Risk"
                  count={mapLoading ? "—" : groveStats.atRiskCount}
                  pct={mapLoading ? "—" : `${groveStats.atRiskPct}%`}
                />
              </View>
            </View>
          </Pressable>
        ) : null}

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Recent scans</Text>
            <Pressable
              onPress={() => router.push("/(app)/scan-history")}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="View all scan history"
            >
              <Text style={styles.sectionLink}>View all</Text>
            </Pressable>
          </View>
          {recentScans.length === 0 ? (
            <Text style={styles.sectionEmpty}>
              No scans yet — tap Dr. Juan above to get started.
            </Text>
          ) : (
            recentScans.map((scan, index) => (
              <RecentScanRow
                key={scan.id}
                scan={scan}
                isLast={index === recentScans.length - 1}
              />
            ))
          )}
        </View>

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

        <Text style={styles.footerText}>
          AI diagnostics support — not replace — agronomist judgment.
        </Text>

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
                <Text style={styles.investorAccessTitle}>Investor access</Text>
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
                accessibilityLabel="Redeem investor access code"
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

function RecentScanRow({
  scan,
  isLast,
}: {
  scan: ScanHistoryEntry;
  isLast: boolean;
}) {
  const chip = HEALTH_CHIP[scan.healthStatus];

  return (
    <Pressable
      style={({ pressed }) => [
        styles.scanRow,
        !isLast && styles.scanRowBorder,
        pressed && styles.pressed,
      ]}
      onPress={() =>
        router.push({
          pathname: "/(app)/scan-result",
          params: { result: scan.resultJson },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`${scan.speciesName}, ${chip.label}, ${formatRelativeScanTime(scan.scannedAt)}`}
    >
      <View style={styles.scanRowMain}>
        <Text style={styles.scanSpecies}>{scan.speciesName}</Text>
        <Text style={styles.scanTime}>{formatRelativeScanTime(scan.scannedAt)}</Text>
      </View>
      <View style={[styles.healthChip, { backgroundColor: chip.bg }]}>
        <Text style={[styles.healthChipText, { color: chip.color }]}>{chip.label}</Text>
      </View>
      <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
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

  /* Header nav */
  headerNav: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: 14,
    borderBottomLeftRadius: radii.input,
    borderBottomRightRadius: radii.input,
    ...shadows.badge,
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

  weatherStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  weatherIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  weatherBody: {
    flex: 1,
    gap: 1,
  },
  weatherTemp: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
  },
  weatherMeta: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.textMuted,
  },
  syncCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  syncIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  syncBody: { flex: 1 },
  syncTitle: { fontSize: 14, fontWeight: "800", color: colors.text },
  syncMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2, lineHeight: 17 },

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
    ...StyleSheet.absoluteFillObject,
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
    gap: 8,
    backgroundColor: "#FEF9E7",
    borderRadius: radii.input,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#F5E6A3",
  },
  alertText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: colors.text,
    lineHeight: 16,
  },

  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginBottom: 0,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  sectionLink: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.primary,
  },
  sectionEmpty: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
    paddingVertical: 4,
  },
  scanRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
  },
  scanRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  scanRowMain: {
    flex: 1,
    gap: 1,
  },
  scanSpecies: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  scanTime: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
  },
  healthChip: {
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 3,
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
    ...StyleSheet.absoluteFillObject,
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
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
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
    ...StyleSheet.absoluteFillObject,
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

  footerText: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 15,
    textAlign: "center",
    paddingHorizontal: 8,
  },

  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
