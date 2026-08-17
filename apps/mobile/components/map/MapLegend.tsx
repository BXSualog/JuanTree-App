import { StyleSheet, Text, View } from "react-native";
import { colors, layout } from "../../constants/theme";

const LEGEND_ITEMS = [
  { label: "Healthy", color: colors.healthy },
  { label: "Due Care", color: colors.monitoring },
  { label: "Intensive Care", color: colors.atRisk },
] as const;

export function MapLegend() {
  return (
    <View style={styles.wrap}>
      {LEGEND_ITEMS.map((item) => (
        <View key={item.label} style={styles.item}>
          <View style={[styles.dot, { backgroundColor: item.color }]} />
          <Text style={styles.label}>{item.label}</Text>
        </View>
      ))}
      <Text style={styles.attribution}>Map data © OpenStreetMap</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: layout.screenPaddingX,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  label: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
  },
  attribution: {
    marginLeft: "auto",
    fontSize: 10,
    color: colors.textMuted,
  },
});
