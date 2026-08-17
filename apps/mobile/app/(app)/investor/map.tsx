import { useEffect, useMemo, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { MapExplorer } from "../../../components/map/MapExplorer";
import type { MapViewMode, PlotMapArea, TreeMapPin } from "../../../components/map/types";
import { colors } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { api, toMapPin } from "../../../lib/api";

export default function InvestorMapScreen() {
  const { accessToken } = useAuth();
  const router = useRouter();
  const { viewMode: viewModeParam } = useLocalSearchParams<{ viewMode?: string }>();
  const initialViewMode: MapViewMode = viewModeParam === "area" ? "area" : "tree";
  const [trees, setTrees] = useState<TreeMapPin[]>([]);
  const [plots, setPlots] = useState<Array<Omit<PlotMapArea, "fillColor">>>([]);
  const [plotConversationIds, setPlotConversationIds] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accessToken) return;
    Promise.all([
      api.getTreeMap(accessToken),
      api.getMessageThreads(accessToken).catch(() => ({ threads: [] })),
    ])
      .then(([mapData, messages]) => {
        setTrees(mapData.trees.map(toMapPin));
        setPlots(mapData.plots);
        const map: Record<string, string> = {};
        for (const thread of messages.threads) {
          if (thread.plotId) map[thread.plotId] = thread.id;
        }
        setPlotConversationIds(map);
      })
      .catch(() => {
        setTrees([]);
        setPlots([]);
        setPlotConversationIds({});
      })
      .finally(() => setLoading(false));
  }, [accessToken]);

  const conversationMap = useMemo(() => plotConversationIds, [plotConversationIds]);

  async function handleStartConversation(plotId: string) {
    if (!accessToken) return;
    try {
      const { conversationId } = await api.startConversation(accessToken, plotId);
      setPlotConversationIds((prev) => ({ ...prev, [plotId]: conversationId }));
      router.push(`/(app)/investor/messages/${conversationId}`);
    } catch (error) {
      Alert.alert(
        "Could not start chat",
        error instanceof Error ? error.message : "No steward assigned to this plot.",
      );
    }
  }

  return (
    <View style={styles.safe}>
      <ScreenHeader title="Map" subtitle="Explore geotagged trees across your plots" />
      <MapExplorer
        trees={trees}
        plots={plots}
        loading={loading}
        initialViewMode={initialViewMode}
        viewerRole="investor"
        plotConversationIds={conversationMap}
        onStartConversation={handleStartConversation}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
