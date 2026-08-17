import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import type { MapStatusFilterValue } from "./MapStatusFilter";
import { MapBottomSheet } from "./MapBottomSheet";
import { MapStatusFilter } from "./MapStatusFilter";
import { MapViewToggle } from "./MapViewToggle";
import TreeMap from "./TreeMap";
import type { MapSelection, MapViewMode, PlotMapArea, TreeMapPin } from "./types";
import { buildPlotAreas } from "./utils";
import { colors } from "../../constants/theme";

export type MapViewerRole = "investor" | "steward";

interface MapExplorerProps {
  trees: TreeMapPin[];
  plots: Array<Omit<PlotMapArea, "fillColor">>;
  loading?: boolean;
  initialViewMode?: MapViewMode;
  initialStatusFilter?: MapStatusFilterValue;
  initialPlotId?: string;
  initialTreeId?: string;
  viewerRole?: MapViewerRole;
  plotConversationIds?: Record<string, string>;
  onStartConversation?: (plotId: string) => void;
}

export function MapExplorer({
  trees,
  plots,
  loading = false,
  initialViewMode = "tree",
  initialStatusFilter = "ALL",
  initialPlotId,
  initialTreeId,
  viewerRole = "investor",
  plotConversationIds = {},
  onStartConversation,
}: MapExplorerProps) {
  const [viewMode, setViewMode] = useState<MapViewMode>(initialViewMode);
  const [statusFilter, setStatusFilter] = useState<MapStatusFilterValue>(initialStatusFilter);
  const [selection, setSelection] = useState<MapSelection | null>(null);
  const [flyToTarget, setFlyToTarget] = useState<{ lat: number; lng: number; zoom: number } | null>(null);

  const areas = useMemo(() => buildPlotAreas(plots), [plots]);

  const visibleTrees = useMemo(
    () => (statusFilter === "ALL" ? trees : trees.filter((t) => t.status === statusFilter)),
    [trees, statusFilter],
  );

  useEffect(() => {
    setViewMode(initialViewMode);
  }, [initialViewMode]);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  useEffect(() => {
    if (!initialPlotId || areas.length === 0) return;
    const area = areas.find((a) => a.id === initialPlotId);
    if (!area) return;
    setViewMode("area");
    setSelection({ type: "area", area });
    setFlyToTarget({ lat: area.centerLat, lng: area.centerLng, zoom: 14 });
  }, [initialPlotId, areas]);

  useEffect(() => {
    if (!initialTreeId || trees.length === 0) return;
    const tree = trees.find((t) => t.id === initialTreeId);
    if (!tree) return;
    setViewMode("tree");
    setSelection({ type: "tree", tree });
    setFlyToTarget({ lat: tree.lat, lng: tree.lng, zoom: 17 });
  }, [initialTreeId, trees]);

  function handleSelect(sel: MapSelection) {
    setSelection(sel);
    if (sel.type === "tree") {
      setFlyToTarget({ lat: sel.tree.lat, lng: sel.tree.lng, zoom: 17 });
    } else {
      setFlyToTarget({ lat: sel.area.centerLat, lng: sel.area.centerLng, zoom: 14 });
    }
  }

  function handleViewModeChange(mode: MapViewMode) {
    setViewMode(mode);
    setSelection(null);
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.mapArea}>
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <>
            <TreeMap
              trees={visibleTrees}
              areas={areas}
              viewMode={viewMode}
              onSelect={handleSelect}
              flyToTarget={flyToTarget}
              selectedId={selection?.type === "tree" ? selection.tree.id : null}
            />
            <MapViewToggle value={viewMode} onChange={handleViewModeChange} />
          </>
        )}
      </View>

      {viewMode === "tree" ? (
        <MapStatusFilter value={statusFilter} onChange={setStatusFilter} />
      ) : null}

      <MapBottomSheet
        selection={selection}
        onClose={() => setSelection(null)}
        viewerRole={viewerRole}
        plotConversationIds={plotConversationIds}
        onStartConversation={onStartConversation}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
  },
  mapArea: {
    flex: 1,
    position: "relative",
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.mintSoft,
  },
});
