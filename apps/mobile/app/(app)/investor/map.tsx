import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { MapExplorer } from "../../../components/map/MapExplorer";
import type { MapViewMode, PlotMapArea, TreeMapPin } from "../../../components/map/types";
import { colors } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { api, toMapPin } from "../../../lib/api";

export default function InvestorMapScreen() {
  const { accessToken } = useAuth();
  const { viewMode: viewModeParam } = useLocalSearchParams<{ viewMode?: string }>();
  const initialViewMode: MapViewMode = viewModeParam === "area" ? "area" : "tree";
  const [trees, setTrees] = useState<TreeMapPin[]>([]);
  const [plots, setPlots] = useState<Array<Omit<PlotMapArea, "fillColor">>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accessToken) return;
    api
      .getTreeMap(accessToken)
      .then((data) => {
        setTrees(data.trees.map(toMapPin));
        setPlots(data.plots);
      })
      .catch(() => {
        setTrees([]);
        setPlots([]);
      })
      .finally(() => setLoading(false));
  }, [accessToken]);

  return (
    <View style={styles.safe}>
      <ScreenHeader title="Map" subtitle="Explore geotagged trees across your plots" />
      <MapExplorer trees={trees} plots={plots} loading={loading} initialViewMode={initialViewMode} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
