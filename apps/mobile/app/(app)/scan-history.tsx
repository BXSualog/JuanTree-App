import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, layout, radii } from "../../constants/theme";
import { useHeaderTopPadding } from "../../lib/screenInsets";
import { fetchMyScans } from "../../lib/plantDoctorApi";
import {
  deleteScanFromHistory,
  formatRelativeScanTime,
  getScansForTree,
  HEALTH_CHIP,
  loadScanHistory,
  mergeServerScans,
  type ScanHistoryEntry,
} from "../../lib/scanHistory";

export default function ScanHistoryScreen() {
  const insets = useSafeAreaInsets();
  const topPadding = useHeaderTopPadding();
  const params = useLocalSearchParams<{ treeId?: string; treeTag?: string }>();
  const [entries, setEntries] = useState<ScanHistoryEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(
    () => getScansForTree(entries, params.treeId, params.treeTag),
    [entries, params.treeId, params.treeTag],
  );

  const timeline = useMemo(
    () =>
      [...filtered]
        .sort(
          (a, b) => new Date(a.scannedAt).getTime() - new Date(b.scannedAt).getTime(),
        )
        .slice(-10),
    [filtered],
  );

  const loadHistory = useCallback(async () => {
    const local = await loadScanHistory();
    const server = await fetchMyScans(params.treeId);
    const merged = server.length > 0 ? await mergeServerScans(server) : local;
    setEntries(merged.length > 0 ? merged : local);
  }, [params.treeId]);

  useFocusEffect(
    useCallback(() => {
      void loadHistory();
    }, [loadHistory]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  }

  function openScan(entry: ScanHistoryEntry) {
    router.push({
      pathname: "/(app)/scan-result",
      params: {
        result: entry.resultJson,
        treeId: entry.treeId,
        treeTag: entry.treeTag,
      },
    });
  }

  function confirmDelete(entry: ScanHistoryEntry) {
    Alert.alert("Delete scan?", "Remove this entry from local history?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteScanFromHistory(entry.id);
          await loadHistory();
        },
      },
    ]);
  }

  const title = params.treeTag
    ? `Scans — ${params.treeTag}`
    : params.treeId
      ? "Tree scan timeline"
      : "Scan history";

  return (
    <View style={[styles.root, { paddingTop: topPadding }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{title}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {timeline.length >= 2 ? (
          <View style={styles.timelineCard}>
            <Text style={styles.sectionTitle}>Health timeline</Text>
            <Text style={styles.sectionSub}>
              Last {timeline.length} scans — score out of 100
            </Text>
            <View style={styles.timelineBars}>
              {timeline.map((entry) => {
                const chip = HEALTH_CHIP[entry.healthStatus];
                return (
                  <View key={entry.id} style={styles.timelineRow}>
                    <Text style={styles.timelineDate}>
                      {new Date(entry.scannedAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </Text>
                    <View style={styles.timelineTrack}>
                      <View
                        style={[
                          styles.timelineFill,
                          {
                            width: `${Math.max(4, entry.healthScore)}%`,
                            backgroundColor: chip.color,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.timelineScore, { color: chip.color }]}>
                      {entry.healthScore}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>All scans</Text>
        {filtered.length === 0 ? (
          <Text style={styles.empty}>
            No scans yet. Use Dr Juan to analyze a tree and track health over time.
          </Text>
        ) : (
          filtered.map((entry) => {
            const chip = HEALTH_CHIP[entry.healthStatus];
            return (
              <Pressable
                key={entry.id}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                onPress={() => openScan(entry)}
                onLongPress={() => confirmDelete(entry)}
              >
                <View style={styles.rowMain}>
                  <Text style={styles.species}>{entry.speciesName}</Text>
                  <Text style={styles.meta}>
                    {formatRelativeScanTime(entry.scannedAt)}
                    {entry.treeTag ? ` · ${entry.treeTag}` : ""}
                    {entry.diseaseCount > 0 ? ` · ${entry.diseaseCount} symptom(s)` : ""}
                  </Text>
                </View>
                <View style={[styles.chip, { backgroundColor: chip.bg }]}>
                  <Text style={[styles.chipText, { color: chip.color }]}>{chip.label}</Text>
                </View>
                <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
              </Pressable>
            );
          })
        )}

        <Text style={styles.hint}>Long-press a scan to delete from local history.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: 12,
  },
  backBtn: { padding: 4, marginRight: 8 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: "800", color: colors.text },
  headerSpacer: { width: 30 },
  content: { paddingHorizontal: layout.screenPaddingX, gap: 12 },
  timelineCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: colors.text, marginBottom: 4 },
  sectionSub: { fontSize: 12, color: colors.textMuted, marginBottom: 12 },
  timelineBars: { gap: 8 },
  timelineRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  timelineDate: { width: 52, fontSize: 11, color: colors.textMuted },
  timelineTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.mintSoft,
    overflow: "hidden",
  },
  timelineFill: { height: "100%", borderRadius: 4 },
  timelineScore: { width: 28, fontSize: 12, fontWeight: "700", textAlign: "right" },
  empty: { fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  pressed: { opacity: 0.85 },
  rowMain: { flex: 1, gap: 2 },
  species: { fontSize: 15, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
  chip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radii.pill },
  chipText: { fontSize: 11, fontWeight: "700" },
  hint: { fontSize: 11, color: colors.textMuted, textAlign: "center", marginTop: 8 },
});
