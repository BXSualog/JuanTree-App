import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScreenLayout } from "../../../components/ScreenLayout";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { api, type ApiAvailablePlot } from "../../../lib/api";

export default function InvestorInvestScreen() {
  const { accessToken } = useAuth();
  const [plots, setPlots] = useState<ApiAvailablePlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hectares, setHectares] = useState("0.25");
  const [submitting, setSubmitting] = useState(false);

  const loadPlots = useCallback(async () => {
    if (!accessToken) return;
    const data = await api.getAvailablePlots(accessToken);
    setPlots(data.plots);
    setSelectedId((prev) => {
      if (prev && data.plots.some((p) => p.id === prev)) return prev;
      return data.plots[0]?.id ?? null;
    });
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return;
    loadPlots()
      .catch(() => setPlots([]))
      .finally(() => setLoading(false));
  }, [accessToken, loadPlots]);

  async function onRefresh() {
    setRefreshing(true);
    try {
      await loadPlots();
    } catch {
      setPlots([]);
    } finally {
      setRefreshing(false);
    }
  }

  const selected = plots.find((p) => p.id === selectedId) ?? null;

  async function confirmInvest() {
    if (!accessToken || !selected) return;
    const hectaresOwned = Number(hectares);
    if (!Number.isFinite(hectaresOwned) || hectaresOwned <= 0) {
      Alert.alert("Invalid amount", "Enter a positive number of hectares.");
      return;
    }
    if (hectaresOwned > selected.remainingHectares) {
      Alert.alert(
        "Exceeds capacity",
        `Only ${selected.remainingHectares.toFixed(2)} ha remaining on this plot.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      await api.createInvestment(accessToken, {
        plotId: selected.id,
        hectaresOwned,
      });
      Alert.alert("Investment recorded", `You're now co-planting on ${selected.name}.`, [
        { text: "View portfolio", onPress: () => router.replace("/(app)/investor/home") },
      ]);
    } catch (error) {
      Alert.alert("Could not invest", error instanceof Error ? error.message : "Try again later.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenLayout
      title="Invest in a plot"
      subtitle="Browse open hectares and join a plot"
      showNotifications={false}
      showProfile={false}
      scrollable
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : plots.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="leaf-outline" size={40} color={colors.sage} />
          <Text style={styles.emptyTitle}>No plots available</Text>
          <Text style={styles.emptyText}>
            All open plots are fully allocated, or you already invest in every available plot.
          </Text>
        </View>
      ) : (
        <>
          <Text style={styles.sectionLabel}>AVAILABLE PLOTS</Text>
          {plots.map((plot) => {
            const active = plot.id === selectedId;
            return (
              <Pressable
                key={plot.id}
                style={[styles.plotCard, active && styles.plotCardActive]}
                onPress={() => {
                  setSelectedId(plot.id);
                  setHectares(Math.min(0.25, plot.remainingHectares).toFixed(2));
                }}
              >
                <View style={styles.plotHeader}>
                  <Text style={styles.plotName}>{plot.name}</Text>
                  {active ? (
                    <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                  ) : null}
                </View>
                <Text style={styles.plotMeta}>
                  {plot.species ?? "Mixed species"} · {plot.treeCount} trees
                </Text>
                <Text style={styles.plotRemain}>
                  {plot.remainingHectares.toFixed(2)} ha available of {plot.hectares.toFixed(2)} ha
                </Text>
                {!plot.hasSteward ? (
                  <Text style={styles.plotWarn}>No steward assigned yet</Text>
                ) : null}
              </Pressable>
            );
          })}

          {selected ? (
            <View style={styles.formCard}>
              <Text style={styles.sectionLabel}>HECTARES TO INVEST</Text>
              <TextInput
                style={styles.input}
                value={hectares}
                onChangeText={setHectares}
                keyboardType="decimal-pad"
                placeholder="0.25"
                placeholderTextColor={colors.textMuted}
              />
              <Text style={styles.hint}>
                Max {selected.remainingHectares.toFixed(2)} ha on {selected.name}
              </Text>
              <Pressable
                style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
                onPress={confirmInvest}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="leaf" size={16} color="#fff" />
                    <Text style={styles.submitText}>Confirm investment</Text>
                  </>
                )}
              </Pressable>
            </View>
          ) : null}
        </>
      )}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: 48, alignItems: "center" },
  empty: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: { fontSize: 17, fontWeight: "800", color: colors.text, marginTop: 8 },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: "center", lineHeight: 20 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    color: colors.textMuted,
    marginBottom: 10,
    marginTop: 4,
  },
  plotCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 16,
    marginBottom: layout.cardGap,
    borderWidth: 2,
    borderColor: "transparent",
    ...shadows.badge,
  },
  plotCardActive: {
    borderColor: colors.primary,
  },
  plotHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  plotName: { fontSize: 16, fontWeight: "800", color: colors.text, flex: 1 },
  plotMeta: { fontSize: 13, color: colors.textMuted, marginTop: 4, fontWeight: "500" },
  plotRemain: { fontSize: 13, color: colors.primary, fontWeight: "700", marginTop: 8 },
  plotWarn: { fontSize: 12, color: colors.monitoring, fontWeight: "600", marginTop: 4 },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 16,
    marginTop: 8,
    marginBottom: 24,
    ...shadows.card,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    backgroundColor: colors.background,
  },
  hint: { fontSize: 12, color: colors.textMuted, marginTop: 8, marginBottom: 16 },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.input,
    paddingVertical: 14,
  },
  submitText: { color: "#fff", fontSize: 15, fontWeight: "800" },
});
