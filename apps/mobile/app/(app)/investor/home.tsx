import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, Dimensions, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { ScreenLayout } from "../../../components/ScreenLayout";
import { TreeMapPreview } from "../../../components/map/TreeMapPreview";
import type { PlotMapArea, TreeMapPin } from "../../../components/map/types";
import { buildPlotAreas } from "../../../components/map/utils";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { api, toMapPin, type ApiActivityItem, type ApiWeather } from "../../../lib/api";
import { getCurrentCoords } from "../../../lib/location";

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

export default function InvestorHomeScreen() {
  const { user, accessToken } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    totalTrees: 0,
    totalHectares: 0,
    healthyCount: 0,
    atRiskCount: 0,
    plotCount: 0,
    healthPercent: 0,
  });
  const [weather, setWeather] = useState<ApiWeather | null>(null);
  const [activity, setActivity] = useState<ApiActivityItem[]>([]);
  const [mapTrees, setMapTrees] = useState<TreeMapPin[]>([]);
  const [mapAreas, setMapAreas] = useState<PlotMapArea[]>([]);

  async function loadData() {
    if (!accessToken) return;
    try {
      const coords = await getCurrentCoords();
      const [portfolio, weatherData, activityData, mapData] = await Promise.all([
        api.getPortfolio(accessToken),
        api.getWeather(accessToken, coords ?? undefined).catch(() => null),
        api.getActivity(accessToken).catch(() => ({ activity: [] })),
        api.getTreeMap(accessToken).catch(() => ({ trees: [], plots: [] })),
      ]);

      setSummary(portfolio.summary);
      setWeather(weatherData);
      setActivity(activityData.activity);
      setMapTrees(mapData.trees.map(toMapPin));
      setMapAreas(buildPlotAreas(mapData.plots));
    } catch {
      // API unavailable or no investments yet
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [accessToken]);

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  const [activeCard, setActiveCard] = useState(0);
  const CARD_W = Dimensions.get("window").width - layout.screenPaddingX * 2;

  const firstName = user?.fullName?.split(" ")[0] ?? "Co-Planter";
  const climateIcon = useMemo(() => getClimateIcon(weather), [weather]);

  // Derive health counts directly from mapTrees — same source the map uses —
  // so home stats and map dots always agree.
  const liveStats = useMemo(() => {
    if (mapTrees.length === 0) {
      // Fall back to portfolio summary while trees haven't loaded yet
      return {
        totalTrees: summary.totalTrees,
        healthyCount: summary.healthyCount,
        atRiskCount: summary.atRiskCount,
        monitoringCount: Math.max(summary.totalTrees - summary.healthyCount - summary.atRiskCount, 0),
        totalHectares: summary.totalHectares,
        plotCount: summary.plotCount,
      };
    }
    const healthyCount   = mapTrees.filter((t) => t.status === "HEALTHY").length;
    const atRiskCount    = mapTrees.filter((t) => t.status === "AT_RISK").length;
    const monitoringCount = mapTrees.filter((t) => t.status === "MONITORING").length;
    return {
      totalTrees: mapTrees.length,
      healthyCount,
      atRiskCount,
      monitoringCount,
      totalHectares: summary.totalHectares,
      plotCount: summary.plotCount,
    };
  }, [mapTrees, summary]);

  return (
    <ScreenLayout
      scrollable
      contentStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      <Text style={styles.greeting}>
        {getGreeting()}, <Text style={styles.greetingName}>{firstName}</Text>
      </Text>
      <Text style={styles.greetingSub}>
        {loading
          ? "Loading your tree portfolio…"
          : liveStats.totalTrees === 0
            ? "Start your reforestation journey today."
            : liveStats.atRiskCount > 0
              ? `${liveStats.atRiskCount} ${liveStats.atRiskCount === 1 ? "tree needs" : "trees need"} your attention today.`
              : liveStats.monitoringCount > 0
                ? `${liveStats.monitoringCount} ${liveStats.monitoringCount === 1 ? "tree needs" : "trees need"} due care.`
                : "Your tree portfolio is thriving today."}
      </Text>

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

      {!loading && summary.totalTrees === 0 ? (
        <View style={styles.onboardCard}>
          <View style={styles.onboardIcon}>
            <Ionicons name="leaf" size={26} color={colors.surface} />
          </View>
          <Text style={styles.onboardTitle}>Plant your first investment</Text>
          <Text style={styles.onboardText}>
            You haven't invested in a plot yet. Once you fund trees by the hectare, your portfolio,
            map, and steward updates will appear here.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.onboardBtn, pressed && styles.quickActionPressed]}
            onPress={() => router.push("/(app)/investor/invest")}
            accessibilityRole="button"
            accessibilityLabel="Browse available plots to invest"
          >
            <Ionicons name="leaf-outline" size={16} color="#fff" />
            <Text style={styles.onboardBtnText}>Browse & invest</Text>
          </Pressable>
        </View>
      ) : null}

      {/* ── Swipeable summary carousel ── */}
      <View style={styles.carouselWrap}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={(e) => {
            const w = e.nativeEvent.layoutMeasurement.width;
            if (!w) return;
            const page = Math.round(e.nativeEvent.contentOffset.x / w);
            const clamped = Math.max(0, Math.min(2, page));
            if (clamped !== activeCard) setActiveCard(clamped);
          }}
          onScrollEndDrag={(e) => {
            const w = e.nativeEvent.layoutMeasurement.width;
            if (!w) return;
            const page = Math.round(e.nativeEvent.contentOffset.x / w);
            setActiveCard(Math.max(0, Math.min(2, page)));
          }}
          onMomentumScrollEnd={(e) => {
            const w = e.nativeEvent.layoutMeasurement.width;
            if (!w) return;
            const page = Math.round(e.nativeEvent.contentOffset.x / w);
            setActiveCard(Math.max(0, Math.min(2, page)));
          }}
        >
          {/* Card 1 — Forest Overview */}
          <View style={[styles.summaryCard, { width: CARD_W, backgroundColor: colors.mint }]}>
            {/* Decorative watermark leaf */}
            <Ionicons
              name="leaf"
              size={130}
              color={colors.primaryDark}
              style={styles.cardWatermark}
            />

            {/* Eyebrow */}
            <View style={styles.cardTopRow}>
              <Text style={styles.cardEyebrow}>FOREST OVERVIEW</Text>
              <View style={styles.cardBadgeIcon}>
                <Ionicons name="leaf" size={14} color={colors.surface} />
              </View>
            </View>

            {/* Main body — big number + stats column */}
            <View style={styles.forestBody}>
              <View style={styles.forestLeft}>
                <Text style={styles.forestBigNum}>{liveStats.totalTrees}</Text>
                <Text style={styles.forestUnit}>trees{"\n"}planted</Text>
              </View>
              <View style={styles.forestDivider} />
              <View style={styles.forestStats}>
                <ForestStat icon="grid-outline" value={`${liveStats.plotCount} plot${liveStats.plotCount !== 1 ? "s" : ""}`} label="areas" />
                <ForestStat icon="expand-outline" value={`${liveStats.totalHectares.toFixed(1)} ha`} label="land" />
                <ForestStat
                  icon="trending-up-outline"
                  value={`${(liveStats.totalTrees / Math.max(liveStats.totalHectares, 0.01)).toFixed(1)}`}
                  label="trees/ha"
                />
              </View>
            </View>

            {/* Bottom tagline */}
            <View style={styles.forestFooter}>
              <Ionicons name="location-outline" size={11} color={colors.primaryDark} style={{ opacity: 0.6 }} />
              <Text style={styles.forestFooterText}>Growing across the Philippines</Text>
            </View>
          </View>

          {/* Card 2 — Portfolio Health */}
          {(() => {
            const total = liveStats.totalTrees;
            const pct     = total > 0 ? Math.round((liveStats.healthyCount    / total) * 100) : 0;
            const monPct  = total > 0 ? Math.round((liveStats.monitoringCount / total) * 100) : 0;
            const riskPct = total > 0 ? Math.round((liveStats.atRiskCount     / total) * 100) : 0;
            return (
              <View style={[styles.summaryCard, { width: CARD_W, backgroundColor: colors.surface }]}>
                <View style={styles.cardTopRow}>
                  <Text style={[styles.cardEyebrow, { color: colors.textMuted }]}>PORTFOLIO HEALTH</Text>
                  <View style={[styles.cardBadgeIcon, { backgroundColor: "#E9F7EC" }]}>
                    <Ionicons name="heart" size={14} color={colors.healthy} />
                  </View>
                </View>

                {/* Split: big % left · count rows right */}
                <View style={styles.healthBody}>
                  <View style={styles.healthLeft}>
                    <Text style={[styles.forestBigNum, { color: colors.healthy }]}>{pct}%</Text>
                    <Text style={[styles.forestUnit, { color: colors.textMuted }]}>
                      trees{"\n"}healthy
                    </Text>
                  </View>
                  <View style={styles.forestDivider} />
                  <View style={styles.healthCounts}>
                    <HealthCountRow color={colors.healthy}    count={liveStats.healthyCount}    label="Healthy"    pct={pct} />
                    <HealthCountRow color={colors.monitoring} count={liveStats.monitoringCount} label="Due Care" pct={monPct} />
                    <HealthCountRow color={colors.atRisk}     count={liveStats.atRiskCount}     label="Intensive Care" pct={riskPct} />
                  </View>
                </View>

                {/* Full-width segmented bar — only renders non-zero segments */}
                <View style={styles.healthTrack}>
                  {liveStats.healthyCount > 0 && (
                    <View style={[styles.healthSeg, { flex: liveStats.healthyCount, backgroundColor: colors.healthy }]} />
                  )}
                  {liveStats.monitoringCount > 0 && (
                    <View style={[styles.healthSeg, { flex: liveStats.monitoringCount, backgroundColor: colors.monitoring }]} />
                  )}
                  {liveStats.atRiskCount > 0 && (
                    <View style={[styles.healthSeg, { flex: liveStats.atRiskCount, backgroundColor: colors.atRisk }]} />
                  )}
                  {total === 0 && (
                    <View style={[styles.healthSeg, { flex: 1, backgroundColor: colors.border }]} />
                  )}
                </View>
              </View>
            );
          })()}

          {/* Card 3 — Your Impact */}
          <View style={[styles.summaryCard, { width: CARD_W, backgroundColor: colors.primaryDark }]}>
            <View style={styles.cardTopRow}>
              <Text style={[styles.cardEyebrow, { color: "rgba(255,255,255,0.55)" }]}>YOUR IMPACT</Text>
              <Ionicons name="earth-outline" size={22} color="rgba(255,255,255,0.75)" />
            </View>

            {/* CO₂ stat row */}
            <View style={styles.impactStatRow}>
              <View style={styles.impactStat}>
                <Text style={styles.impactStatValue}>
                  {(liveStats.totalTrees * 22).toLocaleString()}
                  <Text style={styles.impactStatUnit}> kg</Text>
                </Text>
                <Text style={styles.impactStatLabel}>Est. CO₂ / yr</Text>
              </View>
              <View style={styles.impactDivider} />
              <View style={styles.impactStat}>
                <Text style={styles.impactStatValue}>{liveStats.totalTrees}</Text>
                <Text style={styles.impactStatLabel}>trees planted</Text>
              </View>
            </View>

            {/* Divider */}
            <View style={styles.impactSeparator} />

            {/* Blockchain / carbon credits — 2-col grid */}
            <View style={styles.blockchainGrid}>
              <View style={styles.blockchainGridItem}>
                <View style={styles.blockchainIconWrap}>
                  <Ionicons name="logo-bitcoin" size={15} color={colors.sage} />
                </View>
                <Text style={styles.blockchainTitle}>Carbon Credits</Text>
                <Text style={styles.blockchainSub}>Earn per living tree</Text>
                <View style={styles.soonBadge}>
                  <Text style={styles.soonText}>COMING SOON</Text>
                </View>
              </View>
              <View style={styles.blockchainGridDivider} />
              <View style={styles.blockchainGridItem}>
                <View style={styles.blockchainIconWrap}>
                  <Ionicons name="shield-checkmark-outline" size={15} color={colors.sage} />
                </View>
                <Text style={styles.blockchainTitle}>On-Chain Records</Text>
                <Text style={styles.blockchainSub}>Immutable ledger</Text>
                <View style={styles.soonBadge}>
                  <Text style={styles.soonText}>COMING SOON</Text>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Page dots — width animates between 6 (inactive) and 20 (active) */}
        <View style={styles.dotsRow}>
          {[0, 1, 2].map((i) => (
            <CarouselDot key={i} active={activeCard === i} />
          ))}
        </View>
      </View>

      <View style={styles.chipRow}>
        <StatTile
          tint={colors.mintSoft}
          icon="heart-outline"
          color={colors.healthy}
          label="Healthy"
          value={liveStats.healthyCount}
          onPress={() => router.push("/(app)/investor/trees")}
        />
        <StatTile
          tint="#FBF0CE"
          icon="eye-outline"
          color={colors.monitoring}
          label="Due Care"
          value={liveStats.monitoringCount}
          onPress={() => router.push("/(app)/investor/trees")}
        />
        <StatTile
          tint="#FDECEC"
          icon="alert-circle-outline"
          color={colors.atRisk}
          label="Intensive Care"
          value={liveStats.atRiskCount}
          onPress={() => router.push("/(app)/investor/trees")}
        />
      </View>

      <Pressable style={styles.stewardChip} onPress={() => router.push("/(app)/investor/messages")}>
        <View style={[styles.chipIcon, { backgroundColor: colors.mintSoft }]}>
          <Ionicons name="people-outline" size={18} color={colors.primary} />
        </View>
        <Text style={styles.chipLabel}>Stewards</Text>
        <Text style={styles.stewardMeta}>monitoring your plots</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </Pressable>

      <View style={styles.mapHeader}>
        <Text style={styles.mapTitle}>My Plots</Text>
        <Pressable onPress={() => router.push({ pathname: "/(app)/investor/map", params: { viewMode: "area" } })}>
          <Text style={styles.mapLink}>View full map</Text>
        </Pressable>
      </View>
      <Pressable onPress={() => router.push({ pathname: "/(app)/investor/map", params: { viewMode: "area" } })}>
        {mapTrees.length > 0 ? (
          <TreeMapPreview trees={mapTrees} areas={mapAreas} viewMode="area" height={180} />
        ) : (
          <View style={styles.mapEmpty}>
            {loading ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <>
                <Ionicons name="map-outline" size={36} color={colors.sage} />
                <Text style={styles.mapEmptyText}>Invest in a plot to see your trees on the map</Text>
              </>
            )}
          </View>
        )}
      </Pressable>

      <Text style={styles.activityTitle}>Recent Activity</Text>
      <View style={styles.activityCard}>
        {activity.length === 0 ? (
          <Text style={styles.activityEmpty}>
            {loading ? "Loading activity..." : "No steward visits recorded yet."}
          </Text>
        ) : (
          activity.map((item, index) => (
            <View key={item.id} style={styles.activityRow}>
              <View style={styles.activityRail}>
                <View style={styles.activityIcon}>
                  <Ionicons name={item.icon as IoniconName} size={16} color={colors.primary} />
                </View>
                {index < activity.length - 1 ? <View style={styles.activityLine} /> : null}
              </View>
              <View style={styles.activityBody}>
                <Text style={styles.activityHeadline}>{item.title}</Text>
                <Text style={styles.activityMeta}>
                  {item.time} <Text style={styles.activityDot}>•</Text> {item.detail}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>
    </ScreenLayout>
  );
}

function CarouselDot({ active }: { active: boolean }) {
  const width = useRef(new Animated.Value(active ? 20 : 6)).current;
  const opacity = useRef(new Animated.Value(active ? 1 : 0.35)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(width, { toValue: active ? 20 : 6, useNativeDriver: false, bounciness: 0, speed: 20 }),
      Animated.timing(opacity, { toValue: active ? 1 : 0.35, duration: 150, useNativeDriver: false }),
    ]).start();
  }, [active, width, opacity]);

  return (
    <Animated.View
      style={[styles.dot, { width, opacity, backgroundColor: active ? colors.primary : colors.sage }]}
    />
  );
}

function HealthCountRow({
  color, count, label, pct,
}: { color: string; count: number; label: string; pct: number }) {
  return (
    <View style={styles.healthCountRow}>
      <View style={[styles.healthCountDot, { backgroundColor: color }]} />
      <Text style={styles.healthCountNum}>{count}</Text>
      <Text style={styles.healthCountLabel}>{label}</Text>
      <Text style={[styles.healthCountPct, { color }]}>{pct}%</Text>
    </View>
  );
}

function StatTile({
  tint, icon, color, label, value, onPress,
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
      style={({ pressed }) => [styles.statChip, pressed && styles.quickActionPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${value} ${label.toLowerCase()} trees`}
    >
      <View style={[styles.chipIcon, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={[styles.chipValue, { color }]}>{value}</Text>
      <Text style={styles.chipLabel}>{label}</Text>
    </Pressable>
  );
}

function ForestStat({ icon, value, label }: { icon: IoniconName; value: string; label: string }) {
  return (
    <View style={styles.forestStatRow}>
      <Ionicons name={icon} size={12} color={colors.primaryDark} style={{ opacity: 0.7 }} />
      <Text style={styles.forestStatValue}>{value}</Text>
      <Text style={styles.forestStatLabel}>{label}</Text>
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 4 },

  greeting: { fontSize: 26, fontWeight: "800", color: colors.text },
  greetingName: { color: colors.primaryLight, fontStyle: "italic" },
  greetingSub: { fontSize: 13, color: colors.textMuted, marginTop: 4, marginBottom: layout.sectionGap },

  climateCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 18,
    marginBottom: layout.cardGap,
    ...shadows.card,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: colors.textMuted,
    marginBottom: 10,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: -4,
    marginBottom: 12,
  },
  locationText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.primaryDark,
  },
  climateMain: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  climateTemp: { fontSize: 38, fontWeight: "800", color: colors.text },
  climateStatusRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.healthy },
  climateStatus: { fontSize: 12, color: colors.textMuted },
  elevChip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    marginTop: 8,
    backgroundColor: colors.mintSoft,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  elevChipText: { fontSize: 12, fontWeight: "700", color: colors.primaryDark },
  elevDivider: { width: 1, height: 10, backgroundColor: colors.border },
  elevChipLabel: { fontSize: 10, fontWeight: "500", color: colors.textMuted, letterSpacing: 0.3 },
  hourlyRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 14,
  },
  hourlySlot: { alignItems: "center", gap: 6 },
  hourlyTime: { fontSize: 12, color: colors.textMuted },
  hourlyTemp: { fontSize: 13, fontWeight: "700", color: colors.text },

  /* ── Carousel ── */
  carouselWrap: { marginBottom: layout.cardGap },
  summaryCard: {
    borderRadius: radii.card,
    padding: 20,
    height: 218,
    justifyContent: "flex-start",
    overflow: "hidden",
    ...shadows.card,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  cardEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: colors.primaryDark,
  },
  cardBigNum: {
    fontSize: 50,
    fontWeight: "800",
    color: colors.primaryDark,
    lineHeight: 56,
  },
  cardCaption: {
    fontSize: 12,
    color: colors.primaryDark,
    opacity: 0.7,
    marginBottom: 12,
  },
  pillRow: { flexDirection: "row", gap: 8 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(27,67,50,0.1)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillText: { fontSize: 12, fontWeight: "600", color: colors.primaryDark },

  /* ── Forest Overview card ── */
  cardWatermark: {
    position: "absolute",
    bottom: -28,
    right: -18,
    opacity: 0.07,
    transform: [{ rotate: "-20deg" }],
  },
  cardBadgeIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
  },
  forestBody: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 16,
    marginTop: 6,
  },
  forestLeft: {
    justifyContent: "center",
  },
  forestBigNum: {
    fontSize: 58,
    fontWeight: "800",
    color: colors.primaryDark,
    lineHeight: 62,
  },
  forestUnit: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.primaryDark,
    opacity: 0.6,
    lineHeight: 17,
    marginTop: 2,
  },
  forestDivider: {
    width: 1,
    height: "80%",
    backgroundColor: "rgba(27,67,50,0.18)",
  },
  forestStats: {
    flex: 1,
    gap: 8,
    justifyContent: "center",
  },
  forestStatRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  forestStatValue: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.primaryDark,
  },
  forestStatLabel: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.primaryDark,
    opacity: 0.55,
  },
  forestFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: "rgba(27,67,50,0.12)",
    paddingTop: 10,
    marginTop: 8,
  },
  forestFooterText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.primaryDark,
    opacity: 0.6,
  },
  healthBody: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 16,
    marginTop: 6,
    marginBottom: 10,
  },
  healthLeft: { justifyContent: "center" },
  healthCounts: { flex: 1, gap: 7, justifyContent: "center" },
  healthCountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  healthCountDot: { width: 7, height: 7, borderRadius: 4 },
  healthCountNum: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
    minWidth: 18,
  },
  healthCountLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: "500",
    color: colors.textMuted,
  },
  healthCountPct: {
    fontSize: 11,
    fontWeight: "700",
  },
  healthTrack: {
    flexDirection: "row",
    height: 9,
    borderRadius: 999,
    overflow: "hidden",
    gap: 2,
  },
  healthSeg: { borderRadius: 999 },
  healthLegend: { flexDirection: "row", gap: 14 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { fontSize: 11, fontWeight: "600", color: colors.textMuted },
  /* ── Impact card extras ── */
  impactStatRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    gap: 12,
  },
  impactStat: { flex: 1 },
  impactStatValue: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.mint,
    lineHeight: 28,
  },
  impactStatUnit: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.sage,
  },
  impactStatLabel: {
    fontSize: 11,
    color: "rgba(255,255,255,0.5)",
    marginTop: 2,
  },
  impactDivider: {
    width: 1,
    height: 36,
    backgroundColor: "rgba(255,255,255,0.15)",
  },
  impactSeparator: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
    marginBottom: 10,
  },
  blockchainGrid: {
    flexDirection: "row",
    gap: 0,
  },
  blockchainGridItem: {
    flex: 1,
    gap: 3,
  },
  blockchainGridDivider: {
    width: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
    marginHorizontal: 12,
  },
  blockchainIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  blockchainTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "rgba(255,255,255,0.9)",
  },
  soonBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(149,213,178,0.15)",
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: "rgba(149,213,178,0.3)",
    marginTop: 2,
  },
  soonText: {
    fontSize: 7,
    fontWeight: "800",
    color: colors.sage,
    letterSpacing: 0.7,
  },
  blockchainSub: {
    fontSize: 10,
    color: "rgba(255,255,255,0.38)",
    lineHeight: 14,
  },
  dotsRow: { flexDirection: "row", gap: 6, marginTop: 14, justifyContent: "center" },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.sage },
  dotActive: { backgroundColor: colors.primary, width: 18 },

  onboardCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 22,
    alignItems: "center",
    gap: 8,
    marginBottom: layout.cardGap,
    ...shadows.card,
  },
  onboardIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  onboardTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  onboardText: { fontSize: 13, color: colors.textMuted, textAlign: "center", lineHeight: 19 },
  onboardBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 11,
    marginTop: 8,
  },
  onboardBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },

  quickActionPressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },

  chipRow: { flexDirection: "row", gap: 12, marginBottom: layout.cardGap },
  statChip: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.surface,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 8,
    ...shadows.badge,
  },
  chipIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  chipLabel: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  chipValue: { fontSize: 20, fontWeight: "800" },

  stewardChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: layout.sectionGap,
    ...shadows.badge,
  },
  stewardMeta: { fontSize: 12, color: colors.textMuted, marginLeft: "auto", marginRight: 4 },

  mapHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  mapTitle: { fontSize: 17, fontWeight: "800", color: colors.text },
  mapLink: { fontSize: 13, fontWeight: "600", color: colors.primaryLight },
  mapEmpty: {
    height: 160,
    borderRadius: radii.card,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 24,
    ...shadows.card,
  },
  mapEmptyText: { fontSize: 12, color: colors.textMuted, textAlign: "center", lineHeight: 18 },

  activityTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.text,
    marginTop: layout.sectionGap,
    marginBottom: layout.cardGap,
  },
  activityCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    paddingVertical: 18,
    paddingHorizontal: 16,
    ...shadows.card,
  },
  activityEmpty: { textAlign: "center", color: colors.textMuted, paddingVertical: 12 },
  activityRow: { flexDirection: "row" },
  activityRail: { alignItems: "center", marginRight: 12 },
  activityIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  activityLine: {
    flex: 1,
    width: 2,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  activityBody: { flex: 1, paddingBottom: 18 },
  activityHeadline: { fontSize: 14, fontWeight: "700", color: colors.text },
  activityMeta: { fontSize: 12, color: colors.textMuted, marginTop: 3 },
  activityDot: { color: colors.sage },
});
