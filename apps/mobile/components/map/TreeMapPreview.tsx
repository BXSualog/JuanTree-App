import { StyleSheet, View } from "react-native";
import { colors, radii } from "../../constants/theme";
import { shadows } from "../../constants/shadows";
import type { MapViewMode, PlotMapArea, TreeMapPin } from "./types";
import TreeMap from "./TreeMap";

interface TreeMapPreviewProps {
  trees: TreeMapPin[];
  areas?: PlotMapArea[];
  viewMode?: MapViewMode;
  height?: number;
  flat?: boolean;
}

export function TreeMapPreview({
  trees,
  areas = [],
  viewMode = "tree",
  height = 160,
  flat = false,
}: TreeMapPreviewProps) {
  return (
    <View style={[styles.wrap, flat && styles.wrapFlat, !flat && shadows.card, { height }]}>
      <TreeMap trees={trees} areas={areas} viewMode={viewMode} compact initialZoom={13} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radii.card,
    overflow: "hidden",
    backgroundColor: colors.mintSoft,
  },
  wrapFlat: {
    borderRadius: 0,
  },
});
