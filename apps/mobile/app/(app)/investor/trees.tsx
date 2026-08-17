import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PlotSummaryModal, type PlotSummary } from "../../../components/PlotSummaryModal";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { TreeDetailModal } from "../../../components/TreeDetailModal";
import { getPlotFillColor } from "../../../components/map/utils";
import { shadows } from "../../../constants/shadows";
import { getTreeStatusLabel } from "@aquillarai/shared";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { api, formatDiameterInches, type ApiMapPlot, type ApiTree } from "../../../lib/api";

type ViewMode = "tree" | "area" | "species";
type StatusFilter = "ALL" | "HEALTHY" | "MONITORING" | "AT_RISK";

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "HEALTHY", label: "Healthy" },
  { key: "MONITORING", label: "Due Care" },
  { key: "AT_RISK", label: "Intensive Care" },
];

interface TreeSection {
  title: string;
  data: ApiTree[];
}

export default function InvestorTreesScreen() {
  const { accessToken } = useAuth();
  const [viewMode, setViewMode] = useState<ViewMode>("tree");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [query, setQuery] = useState("");
  const [trees, setTrees] = useState<ApiTree[]>([]);
  const [plots, setPlots] = useState<ApiMapPlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [selectedTree, setSelectedTree] = useState<ApiTree | null>(null);
  const [selectedPlot, setSelectedPlot] = useState<PlotSummary | null>(null);

  const loadTrees = useCallback(async () => {
    if (!accessToken) return;
    const data = await api.getTreeMap(accessToken);
    setTrees(data.trees);
    setPlots(data.plots);
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return;
    setLoading(true);
    setError(false);
    loadTrees()
      .catch(() => {
        setTrees([]);
        setPlots([]);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, [accessToken, loadTrees]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadTrees();
      setError(false);
    } catch {
      setError(true);
    } finally {
      setRefreshing(false);
    }
  }, [loadTrees]);

  const filteredTrees = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return trees.filter((t) => {
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (!normalized) return true;
      return (
        t.tag.toLowerCase().includes(normalized) ||
        t.species.toLowerCase().includes(normalized) ||
        t.plot.toLowerCase().includes(normalized)
      );
    });
  }, [trees, query, statusFilter]);

  const totalPlotCount = useMemo(() => new Set(trees.map((t) => t.plotId)).size, [trees]);

  const plotSummaries = useMemo<PlotSummary[]>(() => {
    const groups = new Map<string, ApiTree[]>();
    for (const tree of filteredTrees) {
      const bucket = groups.get(tree.plotId);
      if (bucket) bucket.push(tree);
      else groups.set(tree.plotId, [tree]);
    }

    return [...groups.entries()]
      .map(([plotId, plotTrees]) => {
        const meta = plots.find((p) => p.id === plotId);
        const healthyCount = plotTrees.filter((t) => t.status === "HEALTHY").length;
        const monitoringCount = plotTrees.filter((t) => t.status === "MONITORING").length;
        const atRiskCount = plotTrees.filter(
          (t) => t.status === "AT_RISK" || t.status === "DEAD",
        ).length;
        return {
          id: plotId,
          name: meta?.name ?? plotTrees[0]?.plot ?? "Unknown",
          hectares: meta?.hectares ?? 0,
          species: meta?.species ?? null,
          treeCount: plotTrees.length,
          healthyCount,
          monitoringCount,
          atRiskCount,
          fillColor: getPlotFillColor(healthyCount, monitoringCount, atRiskCount),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [filteredTrees, plots]);

  const sections = useMemo<TreeSection[]>(() => {
    if (filteredTrees.length === 0) return [];

    if (viewMode === "tree") {
      const data = [...filteredTrees].sort((a, b) => a.tag.localeCompare(b.tag));
      return [{ title: "", data }];
    }

    if (viewMode === "area") return [];

    const groups = new Map<string, ApiTree[]>();
    for (const tree of filteredTrees) {
      const bucket = groups.get(tree.species);
      if (bucket) bucket.push(tree);
      else groups.set(tree.species, [tree]);
    }
    return [...groups.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([title, data]) => ({
        title,
        data: data.sort((a, b) => a.tag.localeCompare(b.tag)),
      }));
  }, [filteredTrees, viewMode]);

  const showCount = !loading && !error && trees.length > 0;
  const isAreaMode = viewMode === "area";

  const listHeader = (
    <>
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder={isAreaMode ? "Search by plot name" : "Search by tag, species, or plot"}
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={isAreaMode ? "Search plots" : "Search trees"}
        />
        {query.length > 0 ? (
          <Pressable onPress={() => setQuery("")} hitSlop={8} accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.filters}>
        {(["tree", "area", "species"] as ViewMode[]).map((mode) => (
          <Pressable
            key={mode}
            style={[styles.chip, viewMode === mode && styles.chipActive]}
            onPress={() => setViewMode(mode)}
            accessibilityRole="button"
            accessibilityState={{ selected: viewMode === mode }}
          >
            <Text style={[styles.chipText, viewMode === mode && styles.chipTextActive]}>
              {mode === "tree" ? "Per tree" : mode === "area" ? "Per area" : "Per species"}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.statusFilters}>
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.key;
          const dotColor =
            f.key === "HEALTHY"
              ? colors.healthy
              : f.key === "MONITORING"
                ? colors.monitoring
                : f.key === "AT_RISK"
                  ? colors.atRisk
                  : colors.textMuted;
          return (
            <Pressable
              key={f.key}
              style={[styles.statusChip, active && styles.statusChipActive]}
              onPress={() => setStatusFilter(f.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              {f.key !== "ALL" ? (
                <View style={[styles.statusChipDot, { backgroundColor: dotColor }]} />
              ) : null}
              <Text style={[styles.statusChipText, active && styles.statusChipTextActive]}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {showCount ? (
        <Text style={styles.countText}>
          {isAreaMode
            ? `Showing ${plotSummaries.length} of ${totalPlotCount} ${totalPlotCount === 1 ? "plot" : "plots"} · ${filteredTrees.length} ${filteredTrees.length === 1 ? "tree" : "trees"} total`
            : `Showing ${filteredTrees.length} of ${trees.length} ${trees.length === 1 ? "tree" : "trees"}${
                viewMode === "species"
                  ? ` · ${sections.length} ${sections.length === 1 ? "species" : "species"}`
                  : ""
              }`}
        </Text>
      ) : null}

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="cloud-offline-outline" size={40} color={colors.sage} />
          <Text style={styles.empty}>Couldn't load your trees.</Text>
          <Pressable style={styles.retryBtn} onPress={onRefresh} accessibilityRole="button">
            <Ionicons name="refresh" size={16} color="#fff" />
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}
    </>
  );

  const refreshControl = (
    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
  );

  const emptyComponent =
    !loading && !error ? (
      <View style={styles.emptyWrap}>
        <Ionicons name={isAreaMode ? "map-outline" : "leaf-outline"} size={40} color={colors.sage} />
        <Text style={styles.empty}>
          {trees.length === 0
            ? "No trees yet. Investments will appear here."
            : isAreaMode
              ? "No plots match your search or filter."
              : "No trees match your search or filter."}
        </Text>
      </View>
    ) : null;

  return (
    <View style={styles.safe}>
      <TreeDetailModal tree={selectedTree} onClose={() => setSelectedTree(null)} />
      <PlotSummaryModal plot={selectedPlot} onClose={() => setSelectedPlot(null)} />
      <ScreenHeader title="Trees" subtitle="Browse your portfolio by tree, area, or species" />

      {isAreaMode ? (
        <FlatList
          data={plotSummaries}
          keyExtractor={(item) => item.id}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={listHeader}
          refreshControl={refreshControl}
          ListEmptyComponent={emptyComponent}
          renderItem={({ item }) => (
            <PlotSummaryCard plot={item} onPress={() => setSelectedPlot(item)} />
          )}
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={listHeader}
          refreshControl={refreshControl}
          ListEmptyComponent={emptyComponent}
          renderSectionHeader={({ section }) =>
            section.title ? (
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{section.title}</Text>
                <Text style={styles.sectionCount}>
                  {section.data.length} {section.data.length === 1 ? "tree" : "trees"}
                </Text>
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <TreeCard item={item} onPress={() => setSelectedTree(item)} />
          )}
        />
      )}
    </View>
  );
}

function PlotSummaryCard({ plot, onPress }: { plot: PlotSummary; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${plot.name}, ${plot.treeCount} trees, ${plot.hectares.toFixed(2)} hectares`}
    >
      <View style={[styles.accentBar, { backgroundColor: plot.fillColor }]} />
      <View style={styles.cardInner}>
        <View style={styles.cardHeader}>
          <View style={styles.tagRow}>
            <View style={[styles.tagIcon, { backgroundColor: colors.mintSoft }]}>
              <Ionicons name="map-outline" size={18} color={colors.primaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.tag}>{plot.name}</Text>
              <Text style={styles.speciesSub}>
                {plot.hectares.toFixed(2)} ha · {plot.treeCount}{" "}
                {plot.treeCount === 1 ? "tree" : "trees"}
              </Text>
            </View>
          </View>
          <View style={styles.chevronWrap}>
            <Ionicons name="chevron-forward" size={14} color={colors.primary} />
          </View>
        </View>
        <View style={styles.cardFooter}>
          {plot.healthyCount > 0 ? (
            <View style={styles.footerChip}>
              <View style={[styles.statusChipDot, { backgroundColor: colors.healthy }]} />
              <Text style={styles.footerText}>{plot.healthyCount} healthy</Text>
            </View>
          ) : null}
          {plot.monitoringCount > 0 ? (
            <View style={styles.footerChip}>
              <View style={[styles.statusChipDot, { backgroundColor: colors.monitoring }]} />
              <Text style={styles.footerText}>{plot.monitoringCount} due care</Text>
            </View>
          ) : null}
          {plot.atRiskCount > 0 ? (
            <View style={styles.footerChip}>
              <View style={[styles.statusChipDot, { backgroundColor: colors.atRisk }]} />
              <Text style={styles.footerText}>{plot.atRiskCount} intensive care</Text>
            </View>
          ) : null}
          {plot.species ? (
            <View style={styles.footerChip}>
              <Ionicons name="leaf-outline" size={12} color={colors.primary} />
              <Text style={styles.footerText}>{plot.species}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

function TreeCard({ item, onPress }: { item: ApiTree; onPress: () => void }) {
  const theme = getStatusTheme(item.status);
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.species} ${item.tag}, ${getTreeStatusLabel(item.status).toLowerCase()}`}
    >
      <View style={[styles.accentBar, { backgroundColor: theme.color }]} />
      <View style={styles.cardInner}>
        <View style={styles.cardHeader}>
          <View style={styles.tagRow}>
            <View style={[styles.tagIcon, { backgroundColor: theme.tint }]}>
              <Ionicons name="leaf" size={16} color={theme.color} />
            </View>
            <View>
              <Text style={styles.tag}>{item.tag}</Text>
              <Text style={styles.speciesSub}>{item.species}</Text>
            </View>
          </View>
          <View style={styles.cardRight}>
            <StatusBadge status={item.status} />
            <View style={styles.chevronWrap}>
              <Ionicons name="chevron-forward" size={14} color={colors.primary} />
            </View>
          </View>
        </View>
        <View style={styles.cardFooter}>
          <View style={styles.footerChip}>
            <Ionicons name="map-outline" size={12} color={colors.primary} />
            <Text style={styles.footerText}>{item.plot}</Text>
          </View>
          {item.height ? (
            <View style={styles.footerChip}>
              <Ionicons name="arrow-up-outline" size={12} color={colors.primary} />
              <Text style={styles.footerText}>{item.height}</Text>
            </View>
          ) : null}
          {formatDiameterInches(item.diameter) ? (
            <View style={styles.footerChip}>
              <Ionicons name="resize-outline" size={12} color={colors.primary} />
              <Text style={styles.footerText}>{formatDiameterInches(item.diameter)}</Text>
            </View>
          ) : null}
          {item.ageMonths != null ? (
            <View style={styles.footerChip}>
              <Ionicons name="time-outline" size={12} color={colors.primary} />
              <Text style={styles.footerText}>
                {item.ageMonths < 12 ? `${item.ageMonths} mo` : `${Math.floor(item.ageMonths / 12)} yr`}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

function getStatusTheme(status: string): { color: string; tint: string; textColor: string } {
  switch (status) {
    case "HEALTHY":
      return { color: colors.healthy, tint: "#E3F5EB", textColor: "#1F7A52" };
    case "MONITORING":
      return { color: colors.monitoring, tint: "#FBF0CE", textColor: "#92670A" };
    case "AT_RISK":
      return { color: colors.atRisk, tint: "#FDE7E7", textColor: "#B91C1C" };
    default:
      return { color: colors.dead, tint: "#F1F2F4", textColor: "#6B7280" };
  }
}

function StatusBadge({ status }: { status: string }) {
  const theme = getStatusTheme(status);
  return (
    <View style={[styles.badge, { backgroundColor: theme.tint }]}>
      <View style={[styles.badgeDot, { backgroundColor: theme.color }]} />
      <Text style={[styles.badgeText, { color: theme.textColor }]}>{getTreeStatusLabel(status)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: layout.cardGap,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: radii.input,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
    paddingVertical: 0,
  },
  filters: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, color: colors.textMuted, fontWeight: "600" },
  chipTextActive: { color: "#fff" },
  statusFilters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusChipActive: { backgroundColor: colors.mint, borderColor: colors.sage },
  statusChipDot: { width: 8, height: 8, borderRadius: 4 },
  statusChipText: { fontSize: 12, color: colors.textMuted, fontWeight: "600" },
  statusChipTextActive: { color: colors.primaryDark, fontWeight: "700" },
  countText: {
    paddingHorizontal: layout.screenPaddingX,
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: "600",
    marginBottom: 8,
  },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { flex: 1 },
  listContent: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.screenPaddingBottom,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    marginTop: 4,
  },
  sectionTitle: { fontSize: 14, fontWeight: "800", color: colors.text },
  sectionCount: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  card: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: 20,
    marginBottom: layout.cardGap,
    overflow: "hidden",
    ...shadows.card,
  },
  cardPressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  accentBar: { width: 5 },
  cardInner: { flex: 1, padding: 16 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  chevronWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  tagRow: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  tagIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  tag: { fontSize: 15, fontWeight: "800", color: colors.text },
  speciesSub: { fontSize: 12, color: colors.textMuted, marginTop: 1, fontWeight: "500", fontStyle: "italic" },
  cardFooter: { flexDirection: "row", gap: 8, marginTop: 14, flexWrap: "wrap" },
  footerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.mintSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  footerText: { fontSize: 12, color: colors.primaryDark, fontWeight: "600" },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.3 },
  emptyWrap: { alignItems: "center", marginTop: 48, gap: 12, paddingHorizontal: 24 },
  empty: { textAlign: "center", color: colors.textMuted, lineHeight: 20 },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  retryText: { color: "#fff", fontWeight: "700", fontSize: 13 },
});
