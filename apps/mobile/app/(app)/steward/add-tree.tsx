import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import TreeMap from "../../../components/map/TreeMap";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { COMMON_TREE_SPECIES } from "../../../constants/treeSpecies";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { api, type ApiGeoPlace, type ApiStewardAssignment } from "../../../lib/api";
import { getAccurateCoords, type GeoCoords } from "../../../lib/location";

function parsePlotId(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export default function StewardAddTreeScreen() {
  const { accessToken } = useAuth();
  const { plotId: plotIdParam } = useLocalSearchParams<{ plotId?: string }>();
  const [assignments, setAssignments] = useState<ApiStewardAssignment[]>([]);
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(null);
  const [location, setLocation] = useState<GeoCoords | null>(null);
  const [place, setPlace] = useState<ApiGeoPlace | null>(null);
  const [placeLoading, setPlaceLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [species, setSpecies] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadAssignments = useCallback(async () => {
    if (!accessToken) return;
    const data = await api.getStewardAssignments(accessToken);
    setAssignments(data.assignments);
    const initialPlot =
      parsePlotId(plotIdParam) && data.assignments.some((a) => a.plotId === parsePlotId(plotIdParam))
        ? parsePlotId(plotIdParam)!
        : data.assignments[0]?.plotId ?? null;
    setSelectedPlotId(initialPlot);
  }, [accessToken, plotIdParam]);

  const resolvePlace = useCallback(
    async (coords: GeoCoords) => {
      if (!accessToken) return;
      setPlaceLoading(true);
      try {
        const data = await api.reverseGeocode(accessToken, { lat: coords.lat, lng: coords.lng });
        setPlace(data.place);
      } catch {
        setPlace(null);
      } finally {
        setPlaceLoading(false);
      }
    },
    [accessToken],
  );

  const refreshLocation = useCallback(async () => {
    setLocationLoading(true);
    setLocationError(null);
    setPlace(null);
    const coords = await getAccurateCoords();
    if (!coords) {
      setLocation(null);
      setLocationError("Could not get a fresh GPS fix. Enable location services and try again.");
    } else {
      setLocation(coords);
      void resolvePlace(coords);
      if (coords.accuracyMeters != null && coords.accuracyMeters > 80) {
        setLocationError(
          `GPS accuracy is about ±${Math.round(coords.accuracyMeters)} m. Move outdoors with clear sky, then tap refresh for a better fix.`,
        );
      }
    }
    setLocationLoading(false);
  }, [resolvePlace]);

  useEffect(() => {
    (async () => {
      try {
        await loadAssignments();
      } catch {
        setAssignments([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [loadAssignments]);

  useFocusEffect(
    useCallback(() => {
      refreshLocation();
    }, [refreshLocation]),
  );

  const mapCenter = location ? { lat: location.lat, lng: location.lng } : undefined;

  async function handleRegister() {
    if (!accessToken || !selectedPlotId) {
      Alert.alert("Location required", "Enable GPS so the tree can be pinned at your current position.");
      return;
    }

    const trimmedSpecies = species.trim();
    if (!trimmedSpecies) {
      Alert.alert("Species required", "Enter or select the tree species before registering.");
      return;
    }

    setSaving(true);
    try {
      const freshCoords = await getAccurateCoords({ timeoutMs: 8000 });
      if (!freshCoords) {
        Alert.alert("GPS unavailable", "Could not confirm your current location. Try refreshing GPS and register again.");
        return;
      }
      setLocation(freshCoords);
      void resolvePlace(freshCoords);

      const result = await api.createStewardTree(accessToken, {
        plotId: selectedPlotId,
        lat: freshCoords.lat,
        lng: freshCoords.lng,
        species: trimmedSpecies,
      });
      Alert.alert(
        "Tree registered",
        `${result.auto.tag} · ${trimmedSpecies}\nAge: ${result.auto.ageLabel}\nStatus: ${result.auto.status}`,
        [{ text: "Done", onPress: () => router.back() }],
      );
    } catch (error) {
      Alert.alert("Could not register tree", error instanceof Error ? error.message : "Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.root}>
        <ScreenHeader
          title="Register tree"
          subtitle="Loading assignments…"
          showBrand={false}
          showNotifications={false}
          showProfile={false}
          showBack
        />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (assignments.length === 0) {
    return (
      <View style={styles.root}>
        <ScreenHeader
          title="Register tree"
          subtitle="No assigned plots"
          showBrand={false}
          showNotifications={false}
          showProfile={false}
          showBack
        />
        <View style={styles.centered}>
          <Ionicons name="map-outline" size={40} color={colors.sage} />
          <Text style={styles.emptyTitle}>No plot assignments</Text>
          <Text style={styles.emptyText}>You need an assigned plot before registering trees.</Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title="Register tree"
        subtitle="Pinned at your current GPS location"
        showBrand={false}
        showNotifications={false}
        showProfile={false}
        showBack
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.mapWrap}>
          {locationLoading ? (
            <View style={styles.mapLoading}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.mapLoadingText}>Getting a fresh GPS fix…</Text>
            </View>
          ) : location ? (
            <TreeMap
              trees={[]}
              areas={[]}
              viewMode="tree"
              initialCenter={mapCenter}
              initialZoom={17}
              placementPin={location}
            />
          ) : (
            <View style={styles.mapLoading}>
              <Ionicons name="navigate-outline" size={32} color={colors.sage} />
              <Text style={styles.mapLoadingText}>GPS unavailable</Text>
            </View>
          )}
          <View style={styles.locationBadge}>
            <Ionicons name="navigate" size={14} color={colors.surface} />
            <Text style={styles.locationBadgeText}>Your current location</Text>
          </View>
          <Pressable style={styles.refreshBtn} onPress={refreshLocation} disabled={locationLoading}>
            <Ionicons name="refresh" size={18} color={colors.primary} />
          </Pressable>
        </View>

        {locationError ? (
          <View style={styles.errorCard}>
            <Ionicons name="warning-outline" size={18} color={colors.atRisk} />
            <Text style={styles.errorText}>{locationError}</Text>
            <Pressable style={styles.retryBtn} onPress={refreshLocation}>
              <Text style={styles.retryBtnText}>Retry GPS</Text>
            </Pressable>
          </View>
        ) : location ? (
          <View style={styles.coordsCard}>
            <View style={styles.coordsHeader}>
              <View style={styles.coordsIconWrap}>
                <Ionicons name="location" size={16} color={colors.primary} />
              </View>
              <View style={styles.coordsHeaderText}>
                <Text style={styles.coordsTitle}>Current location</Text>
                {location.accuracyMeters != null ? (
                  <Text style={styles.coordsAccuracy}>
                    ±{Math.round(location.accuracyMeters)} m
                    {location.accuracyMeters <= 25 ? " · Good fix" : location.accuracyMeters <= 80 ? " · Fair" : " · Low"}
                  </Text>
                ) : null}
              </View>
            </View>

            {placeLoading ? (
              <View style={styles.placeLoadingRow}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.placeLoadingText}>Looking up municipality…</Text>
              </View>
            ) : place ? (
              <View style={styles.placeBlock}>
                <Text style={styles.placeMunicipality}>{place.municipality}</Text>
                <Text style={styles.placeProvince}>{place.province}</Text>
              </View>
            ) : (
              <Text style={styles.placeUnavailable}>Municipality and province unavailable for this fix.</Text>
            )}

            <View style={styles.coordsDivider} />
            <View style={styles.coordsRow}>
              <Text style={styles.coordsRowLabel}>Latitude</Text>
              <Text style={styles.coordsRowValue}>{location.lat.toFixed(5)}</Text>
            </View>
            <View style={styles.coordsRow}>
              <Text style={styles.coordsRowLabel}>Longitude</Text>
              <Text style={styles.coordsRowValue}>{location.lng.toFixed(5)}</Text>
            </View>
          </View>
        ) : null}

        <Text style={styles.sectionLabel}>ASSIGNED PLOT</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.plotRow}>
          {assignments.map((assignment) => {
            const active = assignment.plotId === selectedPlotId;
            return (
              <Pressable
                key={assignment.id}
                style={[styles.plotChip, active && styles.plotChipActive]}
                onPress={() => setSelectedPlotId(assignment.plotId)}
              >
                <Text style={[styles.plotChipText, active && styles.plotChipTextActive]}>
                  {assignment.plotName}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.sectionLabel}>TREE SPECIES</Text>
        <TextInput
          value={species}
          onChangeText={setSpecies}
          placeholder="What tree is this? e.g. Narra"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          autoCapitalize="words"
        />
        <View style={styles.speciesRow}>
          {COMMON_TREE_SPECIES.map((name) => {
            const active = species === name;
            return (
              <Pressable
                key={name}
                style={[styles.speciesChip, active && styles.speciesChipActive]}
                onPress={() => setSpecies(name)}
              >
                <Text style={[styles.speciesChipText, active && styles.speciesChipTextActive]}>{name}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.autoCard}>
          <Text style={styles.autoTitle}>Registered automatically</Text>
          <AutoRow icon="barcode-outline" label="Tree ID" value="Next available tag (e.g. JT-0042)" />
          <AutoRow icon="calendar-outline" label="Age" value="New planting (0 years)" />
          <AutoRow icon="leaf-outline" label="Health status" value="Healthy" />
          <AutoRow icon="time-outline" label="Planted date" value="Today" />
          <AutoRow icon="person-outline" label="Recorded by" value="You (steward)" />
        </View>

        <Pressable
          style={[styles.submitBtn, (saving || !location || !species.trim()) && styles.submitBtnDisabled]}
          onPress={handleRegister}
          disabled={saving || !location || !species.trim()}
        >
          {saving ? (
            <ActivityIndicator color={colors.surface} />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={20} color={colors.surface} />
              <Text style={styles.submitBtnText}>Register tree</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function AutoRow({
  icon,
  label,
  value,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  value: string;
}) {
  return (
    <View style={styles.autoRow}>
      <Ionicons name={icon} size={16} color={colors.primary} />
      <Text style={styles.autoLabel}>{label}</Text>
      <Text style={styles.autoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 28 },
  emptyTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: "center" },
  mapWrap: {
    height: 280,
    borderRadius: radii.input,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
    ...shadows.card,
  },
  mapLoading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: colors.mintSoft },
  mapLoadingText: { fontSize: 13, color: colors.textMuted },
  locationBadge: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.primaryDark,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  locationBadgeText: { fontSize: 12, fontWeight: "600", color: colors.surface },
  refreshBtn: {
    position: "absolute",
    right: 12,
    bottom: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.button,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 4,
    paddingBottom: layout.screenPaddingBottom + 24,
    gap: 4,
  },
  errorCard: {
    backgroundColor: "#FDECEC",
    borderRadius: radii.input,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  errorText: { fontSize: 13, color: colors.text, lineHeight: 18 },
  retryBtn: { alignSelf: "flex-start", paddingVertical: 4 },
  retryBtnText: { fontSize: 13, fontWeight: "700", color: colors.primary },
  coordsCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
    ...shadows.badge,
  },
  coordsHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  coordsIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  coordsHeaderText: { flex: 1 },
  coordsTitle: { fontSize: 12, fontWeight: "800", color: colors.textMuted, letterSpacing: 0.6 },
  coordsAccuracy: { fontSize: 12, fontWeight: "600", color: colors.primary, marginTop: 2 },
  placeLoadingRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 2 },
  placeLoadingText: { fontSize: 13, fontWeight: "600", color: colors.textMuted },
  placeBlock: { gap: 2 },
  placeMunicipality: { fontSize: 18, fontWeight: "800", color: colors.text },
  placeProvince: { fontSize: 14, fontWeight: "600", color: colors.primaryDark },
  placeUnavailable: { fontSize: 13, fontWeight: "500", color: colors.textMuted, lineHeight: 18 },
  coordsDivider: { height: 1, backgroundColor: colors.border },
  coordsRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  coordsRowLabel: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  coordsRowValue: { fontSize: 13, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginTop: 8,
    marginBottom: 8,
  },
  plotRow: { gap: 8, paddingBottom: 12 },
  plotChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.badge,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  plotChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  plotChipText: { fontSize: 13, fontWeight: "700", color: colors.text },
  plotChipTextActive: { color: colors.surface },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
    marginBottom: 10,
  },
  speciesRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  speciesChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  speciesChipActive: { backgroundColor: colors.mintSoft, borderColor: colors.primary },
  speciesChipText: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  speciesChipTextActive: { color: colors.primaryDark },
  autoCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
    ...shadows.badge,
  },
  autoTitle: { fontSize: 14, fontWeight: "800", color: colors.text, marginBottom: 2 },
  autoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  autoLabel: { fontSize: 12, fontWeight: "600", color: colors.textMuted, width: 92 },
  autoValue: { flex: 1, fontSize: 12, fontWeight: "600", color: colors.text },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.input,
    paddingVertical: 16,
    ...shadows.button,
  },
  submitBtnDisabled: { opacity: 0.55 },
  submitBtnText: { fontSize: 16, fontWeight: "800", color: colors.surface },
});
