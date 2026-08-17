import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getTreeStatusLabel } from "@aquillarai/shared";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { api, type ApiTree } from "../../../lib/api";
import { openTreeScan } from "../../../lib/plantDoctorRoutes";

type StatusFilter = "ALL" | "HEALTHY" | "MONITORING" | "AT_RISK";

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "HEALTHY", label: "Healthy" },
  { key: "MONITORING", label: "Due Care" },
  { key: "AT_RISK", label: "Intensive Care" },
];

export default function StewardTreesScreen() {
  const { accessToken } = useAuth();
  const [trees, setTrees] = useState<ApiTree[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadTrees = useCallback(async () => {
    if (!accessToken) return;
    const data = await api.getStewardTrees(accessToken);
    setTrees(data.trees);
  }, [accessToken]);

  useEffect(() => {
    loadTrees()
      .catch(() => setTrees([]))
      .finally(() => setLoading(false));
  }, [loadTrees]);

  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return trees.filter((tree) => {
      if (filter !== "ALL" && tree.status !== filter) return false;
      if (!normalized) return true;
      return (
        tree.tag.toLowerCase().includes(normalized) ||
        tree.species.toLowerCase().includes(normalized) ||
        tree.plot.toLowerCase().includes(normalized)
      );
    });
  }, [trees, query, filter]);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Trees"
        subtitle="Browse assigned plot inventory"
        profileRoute="/(app)/steward/profile"
        showBack
      />
      <View style={styles.toolbar}>
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Search tag, species, plot…"
            placeholderTextColor={colors.textMuted}
          />
        </View>
        <View style={styles.filterRow}>
          {FILTERS.map((item) => (
            <Pressable
              key={item.key}
              style={[styles.filterChip, filter === item.key && styles.filterChipActive]}
              onPress={() => setFilter(item.key)}
            >
              <Text style={[styles.filterText, filter === item.key && styles.filterTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                try {
                  await loadTrees();
                } finally {
                  setRefreshing(false);
                }
              }}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.centered}>
              <Text style={styles.emptyText}>No trees match your search.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Pressable
                style={styles.rowMain}
                onPress={() =>
                  router.push({
                    pathname: "/(app)/measure-tree",
                    params: { treeId: item.id, plotId: item.plotId, tag: item.tag },
                  })
                }
              >
                <View style={styles.rowBody}>
                  <Text style={styles.tag}>{item.tag}</Text>
                  <Text style={styles.species}>{item.species}</Text>
                  <Text style={styles.plot}>{item.plot}</Text>
                </View>
                <View style={[styles.statusBadge, statusStyle(item.status)]}>
                  <Text style={styles.statusText}>{getTreeStatusLabel(item.status)}</Text>
                </View>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.scanBtn, pressed && styles.pressed]}
                onPress={() => openTreeScan({ treeId: item.id, treeTag: item.tag, plotId: item.plotId })}
                accessibilityRole="button"
                accessibilityLabel={`Scan ${item.tag} with Dr Juan`}
              >
                <Ionicons name="medkit-outline" size={18} color={colors.primary} />
              </Pressable>
            </View>
          )}
        />
      )}
    </View>
  );
}

function statusStyle(status: ApiTree["status"]) {
  if (status === "HEALTHY") return { backgroundColor: "#E9F7EC" };
  if (status === "MONITORING") return { backgroundColor: "#F5EDD6" };
  return { backgroundColor: "#FDECEC" };
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  toolbar: { paddingHorizontal: layout.screenPaddingX, gap: 10, paddingBottom: 8 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 14, color: colors.text },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  filterTextActive: { color: colors.surface },
  list: { paddingHorizontal: layout.screenPaddingX, paddingBottom: layout.screenPaddingBottom },
  centered: { alignItems: "center", justifyContent: "center", padding: 32 },
  emptyText: { color: colors.textMuted },
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 8,
    marginBottom: 10,
  },
  rowMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  scanBtn: {
    width: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.mintSoft,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.85 },
  rowBody: { flex: 1, gap: 2 },
  tag: { fontSize: 16, fontWeight: "800", color: colors.text },
  species: { fontSize: 13, fontWeight: "600", color: colors.primaryLight },
  plot: { fontSize: 12, color: colors.textMuted },
  statusBadge: { borderRadius: radii.badge, paddingHorizontal: 8, paddingVertical: 4 },
  statusText: { fontSize: 10, fontWeight: "800", color: colors.text },
});
