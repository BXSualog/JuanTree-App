import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import type { MapStatusFilterValue } from "../../../components/map/MapStatusFilter";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { MapExplorer } from "../../../components/map/MapExplorer";
import type { MapViewMode, PlotMapArea, TreeMapPin } from "../../../components/map/types";
import { colors } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { api, toMapPin } from "../../../lib/api";

function parseViewMode(value: string | string[] | undefined): MapViewMode {
  return value === "area" ? "area" : "tree";
}

function parseStatusFilter(value: string | string[] | undefined): MapStatusFilterValue {
  if (value === "HEALTHY" || value === "MONITORING" || value === "AT_RISK" || value === "DEAD") {
    return value;
  }
  return "ALL";
}

function parseParam(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export default function StewardMapScreen() {
  const { accessToken } = useAuth();
  const { viewMode: viewModeParam, statusFilter: statusFilterParam, plotId: plotIdParam, treeId: treeIdParam } =
    useLocalSearchParams<{ viewMode?: string; statusFilter?: string; plotId?: string; treeId?: string }>();
  const initialViewMode = parseViewMode(viewModeParam);
  const initialStatusFilter = parseStatusFilter(statusFilterParam);
  const initialPlotId = parseParam(plotIdParam);
  const initialTreeId = parseParam(treeIdParam);
  const [trees, setTrees] = useState<TreeMapPin[]>([]);
  const [plots, setPlots] = useState<Array<Omit<PlotMapArea, "fillColor">>>([]);
  const [plotConversationIds, setPlotConversationIds] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accessToken) return;
    Promise.all([
      api.getTreeMap(accessToken),
      api.getStewardMessageThreads(accessToken).catch(() => ({ threads: [] })),
    ])
      .then(([mapData, messageData]) => {
        setTrees(mapData.trees.map(toMapPin));
        setPlots(mapData.plots);
        const convMap: Record<string, string> = {};
        for (const thread of messageData.threads) {
          if (thread.plotId) convMap[thread.plotId] = thread.id;
        }
        setPlotConversationIds(convMap);
      })
      .catch(() => {
        setTrees([]);
        setPlots([]);
        setPlotConversationIds({});
      })
      .finally(() => setLoading(false));
  }, [accessToken]);

  const conversationMap = useMemo(() => plotConversationIds, [plotConversationIds]);

  return (
    <View style={styles.safe}>
      <ScreenHeader
        title="Map"
        subtitle="Your assigned plots and tree pins"
        profileRoute="/(app)/steward/profile"
      />
      <MapExplorer
        trees={trees}
        plots={plots}
        loading={loading}
        initialViewMode={initialViewMode}
        initialStatusFilter={initialStatusFilter}
        initialPlotId={initialPlotId}
        initialTreeId={initialTreeId}
        viewerRole="steward"
        plotConversationIds={conversationMap}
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
