import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import type { ComponentProps } from "react";
import { shadows } from "../constants/shadows";
import { colors, layout, radii } from "../constants/theme";
import { useAuth } from "../contexts/AuthContext";
import { api, formatDiameterInches, type ApiGeoPlace, type ApiTree } from "../lib/api";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

interface StatusTheme {
  label: string;
  color: string;
  bg: string;
  gradient: [string, string];
  icon: IoniconName;
}

const STATUS_THEMES: Record<string, StatusTheme> = {
  HEALTHY: {
    label: "Healthy",
    color: colors.healthy,
    bg: "#E8F5E9",
    gradient: ["#E9F7EC", "#D8F3DC"],
    icon: "checkmark-circle",
  },
  MONITORING: {
    label: "Due Care",
    color: colors.monitoring,
    bg: "#FBF0CE",
    gradient: ["#FFF8E6", "#FBF0CE"],
    icon: "eye-outline",
  },
  AT_RISK: {
    label: "Intensive Care",
    color: colors.atRisk,
    bg: "#FDECEC",
    gradient: ["#FFF1F1", "#FDECEC"],
    icon: "warning-outline",
  },
  DEAD: {
    label: "Dead",
    color: colors.dead,
    bg: "#F0F0F0",
    gradient: ["#F5F5F5", "#ECECEC"],
    icon: "close-circle-outline",
  },
};

function formatAge(months: number | null | undefined): string {
  if (months == null) return "—";
  if (months < 12) return `${months} mo`;
  const years = Math.floor(months / 12);
  const rem = months % 12;
  return rem > 0 ? `${years}y ${rem}mo` : `${years} yrs`;
}

interface TreeLookupResultCardProps {
  tree: ApiTree;
  onLogVisit: () => void;
  onViewMap: () => void;
  onClear: () => void;
  scanMode?: boolean;
}

export function TreeLookupResultCard({
  tree,
  onLogVisit,
  onViewMap,
  onClear,
  scanMode = false,
}: TreeLookupResultCardProps) {
  const { accessToken } = useAuth();
  const theme = STATUS_THEMES[tree.status] ?? STATUS_THEMES.HEALTHY;
  const moistureLevel = tree.soilMoisture ?? 0;
  const [place, setPlace] = useState<ApiGeoPlace | null>(null);
  const [placeLoading, setPlaceLoading] = useState(false);

  useEffect(() => {
    if (!accessToken) {
      setPlace(null);
      return;
    }

    let active = true;
    setPlaceLoading(true);
    setPlace(null);

    api
      .reverseGeocode(accessToken, { lat: tree.lat, lng: tree.lng })
      .then((data) => {
        if (active) setPlace(data.place);
      })
      .catch(() => {
        if (active) setPlace(null);
      })
      .finally(() => {
        if (active) setPlaceLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken, tree.id, tree.lat, tree.lng]);

  return (
    <View style={styles.wrap}>
      <Text style={styles.sectionLabel}>TREE FOUND</Text>

      <View style={styles.card}>
        <LinearGradient colors={theme.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={[styles.statusPill, { backgroundColor: theme.bg }]}>
              <View style={[styles.statusDot, { backgroundColor: theme.color }]} />
              <Ionicons name={theme.icon} size={13} color={theme.color} />
              <Text style={[styles.statusPillText, { color: theme.color }]}>{theme.label}</Text>
            </View>
            <Pressable
              onPress={onClear}
              hitSlop={10}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Clear result"
            >
              <Ionicons name="close" size={18} color={colors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.identityRow}>
            {tree.photoUrl ? (
              <Image source={{ uri: tree.photoUrl }} style={styles.photoThumb} />
            ) : (
              <View style={[styles.photoThumb, styles.photoFallback]}>
                <Ionicons name="leaf" size={24} color={colors.primary} />
              </View>
            )}
            <View style={styles.identityBody}>
              <Text style={styles.tag}>{tree.tag}</Text>
              <Text style={styles.species}>{tree.species}</Text>
              <View style={styles.plotChip}>
                <Ionicons name="grid-outline" size={12} color={colors.primary} />
                <Text style={styles.plotChipText}>{tree.plot}</Text>
              </View>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.metricsGrid}>
          <MetricTile icon="resize-outline" label="Height" value={tree.height ?? "—"} />
          <MetricTile
            icon="ellipse-outline"
            label="Diameter"
            value={formatDiameterInches(tree.diameter) ?? tree.diameter ?? "—"}
          />
          <MetricTile icon="time-outline" label="Age" value={formatAge(tree.ageMonths)} />
          <View style={styles.metricTile}>
            <View style={styles.metricIconWrap}>
              <Ionicons name="water-outline" size={15} color={colors.primary} />
            </View>
            <Text style={styles.metricLabel}>Moisture</Text>
            <Text style={styles.metricValue}>
              {tree.soilMoisture != null ? `${tree.soilMoisture}/5` : "—"}
            </Text>
            <View style={styles.moistureTrack}>
              {Array.from({ length: 5 }, (_, index) => (
                <View
                  key={index}
                  style={[
                    styles.moistureSegment,
                    index < moistureLevel && styles.moistureSegmentActive,
                  ]}
                />
              ))}
            </View>
          </View>
        </View>

        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={15} color={colors.primary} style={styles.locationIcon} />
          <View style={styles.locationBody}>
            <Text style={styles.coordsText}>
              {tree.lat.toFixed(5)}, {tree.lng.toFixed(5)}
            </Text>
            {placeLoading ? (
              <View style={styles.placeLoadingRow}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.placeLoadingText}>Looking up municipality…</Text>
              </View>
            ) : place ? (
              <>
                <Text style={styles.municipalityText}>{place.municipality}</Text>
                <Text style={styles.provinceText}>{place.province}</Text>
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [styles.primaryAction, pressed && styles.pressed]}
            onPress={onLogVisit}
            accessibilityRole="button"
            accessibilityLabel="Log visit"
          >
            <Ionicons name="clipboard-outline" size={18} color={colors.surface} />
            <Text style={styles.primaryActionText}>Log visit</Text>
          </Pressable>

          <View style={styles.secondaryRow}>
            <Pressable
              style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}
              onPress={onViewMap}
              accessibilityRole="button"
              accessibilityLabel="View on map"
            >
              <Ionicons name="map-outline" size={16} color={colors.primary} />
              <Text style={styles.secondaryActionText}>View on map</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}
              onPress={onClear}
              accessibilityRole="button"
              accessibilityLabel={scanMode ? "Scan another tree" : "Clear result"}
            >
              <Ionicons
                name={scanMode ? "qr-code-outline" : "refresh-outline"}
                size={16}
                color={colors.primary}
              />
              <Text style={styles.secondaryActionText}>
                {scanMode ? "Scan another" : "Clear result"}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

function MetricTile({
  icon,
  label,
  value,
}: {
  icon: IoniconName;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.metricTile}>
      <View style={styles.metricIconWrap}>
        <Ionicons name={icon} size={15} color={colors.primary} />
      </View>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
    marginTop: 4,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    ...shadows.card,
  },
  hero: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 14,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: "800",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.75)",
    alignItems: "center",
    justifyContent: "center",
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  photoThumb: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  photoFallback: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  identityBody: {
    flex: 1,
    gap: 4,
  },
  tag: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: 0.5,
  },
  species: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.primaryLight,
  },
  plotChip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: colors.border,
  },
  plotChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.text,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 12,
    paddingTop: 14,
    gap: 8,
  },
  metricTile: {
    width: "47.5%",
    backgroundColor: colors.mintSoft,
    borderRadius: radii.input,
    padding: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textMuted,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  metricValue: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
  },
  moistureTrack: {
    flexDirection: "row",
    gap: 4,
    marginTop: 4,
  },
  moistureSegment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  moistureSegmentActive: {
    backgroundColor: colors.primary,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginHorizontal: 16,
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.inputBg,
    borderRadius: radii.input,
  },
  locationIcon: {
    marginTop: 2,
  },
  locationBody: {
    flex: 1,
    gap: 3,
  },
  coordsText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.textMuted,
  },
  placeLoadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  placeLoadingText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textMuted,
  },
  municipalityText: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
    marginTop: 2,
  },
  provinceText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.primaryDark,
  },
  actions: {
    padding: layout.screenPaddingX - 4,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 10,
  },
  primaryAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.input,
    paddingVertical: 14,
    ...shadows.button,
  },
  primaryActionText: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.surface,
  },
  secondaryRow: {
    flexDirection: "row",
    gap: 8,
  },
  secondaryAction: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
  },
  secondaryActionText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
});
