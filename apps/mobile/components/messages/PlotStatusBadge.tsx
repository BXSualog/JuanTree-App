import { StyleSheet, Text, View } from "react-native";
import type { PlotHealthBadge } from "./types";

const BADGE_CONFIG: Record<
  PlotHealthBadge,
  { label: string; backgroundColor: string; textColor: string; dotColor: string }
> = {
  ACTION_NEEDED: {
    label: "ACTION NEEDED",
    backgroundColor: "#FDECEC",
    textColor: "#C1121F",
    dotColor: "#EF4444",
  },
  MONITORING: {
    label: "MONITORING",
    backgroundColor: "#F5EDD6",
    textColor: "#92670A",
    dotColor: "#EAB308",
  },
  HEALTHY: {
    label: "HEALTHY",
    backgroundColor: "#E9F7EC",
    textColor: "#2D6A4F",
    dotColor: "#52B788",
  },
};

export function PlotStatusBadge({ status }: { status: PlotHealthBadge }) {
  const config = BADGE_CONFIG[status];

  return (
    <View style={[styles.badge, { backgroundColor: config.backgroundColor }]}>
      <View style={[styles.dot, { backgroundColor: config.dotColor }]} />
      <Text style={[styles.text, { color: config.textColor }]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
});
