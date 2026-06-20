import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { api, type ApiFieldVisitItem } from "../../../lib/api";

export default function StewardVisitsScreen() {
  const { accessToken } = useAuth();
  const [visits, setVisits] = useState<ApiFieldVisitItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);

  const loadVisits = useCallback(
    async (cursor?: string) => {
      if (!accessToken) return;
      const data = await api.getStewardFieldVisits(accessToken, { cursor, limit: 20 });
      setVisits((current) => (cursor ? [...current, ...data.visits] : data.visits));
      setNextCursor(data.nextCursor);
    },
    [accessToken],
  );

  useEffect(() => {
    loadVisits()
      .catch(() => setVisits([]))
      .finally(() => setLoading(false));
  }, [loadVisits]);

  async function onRefresh() {
    setRefreshing(true);
    try {
      await loadVisits();
    } catch {
      setVisits([]);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="My visits"
        subtitle="Your logged field work"
        profileRoute="/(app)/steward/profile"
        showBack
      />
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={visits}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          ListEmptyComponent={
            <View style={styles.centered}>
              <Ionicons name="clipboard-outline" size={40} color={colors.sage} />
              <Text style={styles.emptyTitle}>No visits yet</Text>
              <Text style={styles.emptyText}>Logged field visits will appear here.</Text>
            </View>
          }
          renderItem={({ item }) => <VisitRow visit={item} />}
          onEndReached={() => {
            if (nextCursor) loadVisits(nextCursor).catch(() => undefined);
          }}
        />
      )}
    </View>
  );
}

function VisitRow({ visit }: { visit: ApiFieldVisitItem }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.plotName}>{visit.plotName}</Text>
        <Text style={styles.time}>{visit.time}</Text>
      </View>
      {visit.treeTag ? (
        <Text style={styles.treeTag}>
          {visit.treeTag} · {visit.treeSpecies}
        </Text>
      ) : (
        <Text style={styles.treeTag}>Plot-level visit</Text>
      )}
      {visit.notes ? <Text style={styles.notes} numberOfLines={2}>{visit.notes}</Text> : null}
      <View style={styles.metaRow}>
        {visit.healthScore != null ? (
          <Text style={styles.metaChip}>Health {visit.healthScore}/5</Text>
        ) : null}
        {visit.syncStatus !== "SYNCED" ? (
          <Text style={[styles.metaChip, styles.pendingChip]}>{visit.syncStatus}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  list: { paddingHorizontal: layout.screenPaddingX, paddingBottom: layout.screenPaddingBottom, gap: 10 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 28, minHeight: 240 },
  emptyTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: "center" },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  plotName: { flex: 1, fontSize: 15, fontWeight: "800", color: colors.text },
  time: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  treeTag: { fontSize: 13, fontWeight: "600", color: colors.primaryLight, marginTop: 4 },
  notes: { fontSize: 13, color: colors.textMuted, marginTop: 6, lineHeight: 18 },
  metaRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  metaChip: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primaryDark,
    backgroundColor: colors.mintSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.badge,
  },
  pendingChip: { backgroundColor: "#FBF0CE", color: colors.monitoring },
});
