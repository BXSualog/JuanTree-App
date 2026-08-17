import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "../../components/ScreenHeader";
import { shadows } from "../../constants/shadows";
import { colors, layout, radii } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { api, type ApiMapPlot, type ApiStewardAssignment, type ApiTree } from "../../lib/api";
import { isPointInPlotBoundary } from "../../lib/geo";
import { getAccurateCoords, type GeoCoords } from "../../lib/location";
import { uriToDataUrl } from "../../lib/photoUtils";
import { submitFieldVisitWithOfflineFallback } from "../../lib/offlineSync";

function parseParam(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

const HEALTH_SCORES = [1, 2, 3, 4, 5] as const;

export default function StewardQuickVisitScreen() {
  const { accessToken } = useAuth();
  const { plotId: plotIdParam, treeId: treeIdParam, tag: tagParam } = useLocalSearchParams<{
    plotId?: string;
    treeId?: string;
    tag?: string;
  }>();

  const [assignments, setAssignments] = useState<ApiStewardAssignment[]>([]);
  const [plotBoundaries, setPlotBoundaries] = useState<Record<string, unknown>>({});
  const [plotTrees, setPlotTrees] = useState<ApiTree[]>([]);
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(null);
  const [selectedTreeId, setSelectedTreeId] = useState<string | null>(null);
  const [location, setLocation] = useState<GeoCoords | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [inPlotStatus, setInPlotStatus] = useState<"unknown" | "inside" | "outside" | "no_boundary">(
    "unknown",
  );
  const [healthScore, setHealthScore] = useState<number>(4);
  const [notes, setNotes] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadAssignments = useCallback(async () => {
    if (!accessToken) return;
    const [data, mapData] = await Promise.all([
      api.getStewardAssignments(accessToken),
      api.getTreeMap(accessToken).catch(() => ({ trees: [], plots: [] as ApiMapPlot[] })),
    ]);
    setAssignments(data.assignments);

    const boundaries: Record<string, unknown> = {};
    for (const plot of mapData.plots) {
      boundaries[plot.id] = plot.boundaryGeojson;
    }
    setPlotBoundaries(boundaries);

    const fromParam = parseParam(plotIdParam);
    const initialPlot =
      fromParam && data.assignments.some((a) => a.plotId === fromParam)
        ? fromParam
        : data.assignments[0]?.plotId ?? null;
    setSelectedPlotId(initialPlot);

    const fromTree = parseParam(treeIdParam);
    setSelectedTreeId(fromTree ?? null);
  }, [accessToken, plotIdParam, treeIdParam]);

  const evaluateInPlot = useCallback(
    (coords: GeoCoords | null, plotId: string | null) => {
      if (!coords || !plotId) {
        setInPlotStatus("unknown");
        return;
      }
      const boundary = plotBoundaries[plotId];
      const result = isPointInPlotBoundary(
        { lat: coords.lat, lng: coords.lng },
        boundary,
      );
      if (result == null) {
        setInPlotStatus("no_boundary");
        return;
      }
      setInPlotStatus(result ? "inside" : "outside");
    },
    [plotBoundaries],
  );

  const refreshLocation = useCallback(async () => {
    setLocationLoading(true);
    setLocationError(null);
    const coords = await getAccurateCoords();
    if (!coords) {
      setLocation(null);
      setInPlotStatus("unknown");
      setLocationError("Could not get a fresh GPS fix. Enable location services and try again.");
    } else {
      setLocation(coords);
      evaluateInPlot(coords, selectedPlotId);
      if (coords.accuracyMeters != null && coords.accuracyMeters > 50) {
        setLocationError(
          `GPS accuracy is about ±${Math.round(coords.accuracyMeters)} m. Move outdoors for a fix under 50 m before logging.`,
        );
      }
    }
    setLocationLoading(false);
  }, [evaluateInPlot, selectedPlotId]);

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

  useEffect(() => {
    evaluateInPlot(location, selectedPlotId);
  }, [evaluateInPlot, location, selectedPlotId]);

  useEffect(() => {
    if (!accessToken || !selectedPlotId) {
      setPlotTrees([]);
      return;
    }
    let active = true;
    api
      .getStewardTrees(accessToken)
      .then((data) => {
        if (!active) return;
        setPlotTrees(data.trees.filter((tree) => tree.plotId === selectedPlotId));
      })
      .catch(() => {
        if (active) setPlotTrees([]);
      });
    return () => {
      active = false;
    };
  }, [accessToken, selectedPlotId]);

  useEffect(() => {
    const fromTree = parseParam(treeIdParam);
    if (fromTree && plotTrees.some((tree) => tree.id === fromTree)) {
      setSelectedTreeId(fromTree);
    }
  }, [plotTrees, treeIdParam]);

  const selectedTree = useMemo(
    () => plotTrees.find((tree) => tree.id === selectedTreeId) ?? null,
    [plotTrees, selectedTreeId],
  );

  const preselectedTag = parseParam(tagParam);

  async function handlePickPhoto() {
    const res = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!res.canceled && res.assets[0]?.uri) {
      setPhotoUri(res.assets[0].uri);
    }
  }

  async function handleSubmit() {
    if (!accessToken || !selectedPlotId) {
      Alert.alert("Plot required", "Select an assigned plot before logging a visit.");
      return;
    }

    setSaving(true);
    try {
      const freshCoords = await getAccurateCoords({ timeoutMs: 8000 });
      if (!freshCoords) {
        Alert.alert("GPS unavailable", "Could not confirm your current location. Try refreshing GPS.");
        return;
      }
      setLocation(freshCoords);

      if (freshCoords.accuracyMeters != null && freshCoords.accuracyMeters > 50) {
        Alert.alert(
          "GPS too imprecise",
          "Field visits require GPS accuracy of 50 m or better. Move to open sky and try again.",
        );
        return;
      }

      const boundary = selectedPlotId ? plotBoundaries[selectedPlotId] : undefined;
      const inPlot = isPointInPlotBoundary(
        { lat: freshCoords.lat, lng: freshCoords.lng },
        boundary,
      );
      if (inPlot === false) {
        Alert.alert(
          "Outside plot boundary",
          "Your GPS point is outside this plot's boundary. Move inside the plot before logging the visit.",
        );
        setInPlotStatus("outside");
        return;
      }
      setInPlotStatus(inPlot == null ? "no_boundary" : "inside");

      const photoDataUrls: string[] = [];
      if (photoUri) {
        const dataUrl = await uriToDataUrl(photoUri);
        if (dataUrl) photoDataUrls.push(dataUrl);
      }

      const payload = {
        plotId: selectedPlotId,
        treeId: selectedTreeId ?? undefined,
        lat: freshCoords.lat,
        lng: freshCoords.lng,
        accuracyM: freshCoords.accuracyMeters ?? undefined,
        notes: notes.trim() || undefined,
        healthScore,
        photoDataUrls: photoDataUrls.length ? photoDataUrls : undefined,
      };

      const result = await submitFieldVisitWithOfflineFallback(accessToken, payload);

      const treeLabel = selectedTree?.tag ?? preselectedTag;
      Alert.alert(
        result.offline ? "Visit queued offline" : "Visit logged",
        result.offline
          ? "Your visit was saved locally and will sync when you're back online."
          : treeLabel
            ? `${treeLabel} · Health ${healthScore}/5\nVisit recorded at your GPS location.`
            : `Plot visit recorded · Health ${healthScore}/5`,
        [{ text: "Done", onPress: () => router.back() }],
      );
    } catch (error) {
      Alert.alert("Could not log visit", error instanceof Error ? error.message : "Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.root}>
        <ScreenHeader
          title="Quick visit log"
          subtitle="Loading…"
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
          title="Quick visit log"
          subtitle="No assigned plots"
          showBrand={false}
          showNotifications={false}
          showProfile={false}
          showBack
        />
        <View style={styles.centered}>
          <Ionicons name="clipboard-outline" size={40} color={colors.sage} />
          <Text style={styles.emptyTitle}>No plot assignments</Text>
          <Text style={styles.emptyText}>You need an assigned plot before logging field visits.</Text>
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
        title="Quick visit log"
        subtitle="Geotagged visit at your current GPS"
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
        <View style={styles.gpsCard}>
          <View style={styles.gpsHeader}>
            <View style={styles.gpsIconWrap}>
              {locationLoading ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name="navigate" size={18} color={colors.primary} />
              )}
            </View>
            <View style={styles.gpsBody}>
              <Text style={styles.gpsTitle}>Current GPS</Text>
              {location ? (
                <Text style={styles.gpsMeta}>
                  {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                  {location.accuracyMeters != null
                    ? ` · ±${Math.round(location.accuracyMeters)} m`
                    : ""}
                </Text>
              ) : (
                <Text style={styles.gpsMeta}>Waiting for location…</Text>
              )}
            </View>
            <Pressable style={styles.refreshBtn} onPress={refreshLocation} disabled={locationLoading}>
              <Ionicons name="refresh" size={18} color={colors.primary} />
            </Pressable>
          </View>
          {locationError ? <Text style={styles.gpsError}>{locationError}</Text> : null}
          {inPlotStatus === "outside" ? (
            <Text style={styles.gpsError}>
              You appear to be outside the selected plot boundary.
            </Text>
          ) : null}
          {inPlotStatus === "inside" ? (
            <Text style={styles.gpsOk}>GPS is inside the plot boundary.</Text>
          ) : null}
          {inPlotStatus === "no_boundary" ? (
            <Text style={styles.gpsMetaInline}>
              No plot boundary on file — accuracy check only.
            </Text>
          ) : null}
        </View>

        <Text style={styles.sectionLabel}>ASSIGNED PLOT</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.plotRow}>
          {assignments.map((assignment) => {
            const active = assignment.plotId === selectedPlotId;
            return (
              <Pressable
                key={assignment.id}
                style={[styles.plotChip, active && styles.plotChipActive]}
                onPress={() => {
                  setSelectedPlotId(assignment.plotId);
                  setSelectedTreeId(null);
                }}
              >
                <Text style={[styles.plotChipText, active && styles.plotChipTextActive]}>
                  {assignment.plotName}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.sectionLabel}>TREE (OPTIONAL)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.plotRow}>
          <Pressable
            style={[styles.treeChip, selectedTreeId == null && styles.treeChipActive]}
            onPress={() => setSelectedTreeId(null)}
          >
            <Text style={[styles.treeChipText, selectedTreeId == null && styles.treeChipTextActive]}>
              Plot visit only
            </Text>
          </Pressable>
          {plotTrees.map((tree) => {
            const active = tree.id === selectedTreeId;
            return (
              <Pressable
                key={tree.id}
                style={[styles.treeChip, active && styles.treeChipActive]}
                onPress={() => setSelectedTreeId(tree.id)}
              >
                <Text style={[styles.treeChipText, active && styles.treeChipTextActive]}>{tree.tag}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {selectedTree ? (
          <View style={styles.treePreview}>
            <Text style={styles.treePreviewTag}>{selectedTree.tag}</Text>
            <Text style={styles.treePreviewMeta}>
              {selectedTree.species} · {selectedTree.plot}
            </Text>
          </View>
        ) : preselectedTag ? (
          <View style={styles.treePreview}>
            <Text style={styles.treePreviewTag}>{preselectedTag}</Text>
            <Text style={styles.treePreviewMeta}>Pre-selected from tag lookup</Text>
          </View>
        ) : null}

        <Text style={styles.sectionLabel}>HEALTH SCORE</Text>
        <View style={styles.scoreRow}>
          {HEALTH_SCORES.map((score) => {
            const active = healthScore === score;
            return (
              <Pressable
                key={score}
                style={[styles.scoreChip, active && styles.scoreChipActive]}
                onPress={() => setHealthScore(score)}
              >
                <Text style={[styles.scoreChipText, active && styles.scoreChipTextActive]}>{score}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.scoreHint}>1 = poor · 5 = excellent</Text>

        <Text style={styles.sectionLabel}>NOTES (OPTIONAL)</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Observations, pests, soil condition…"
          placeholderTextColor={colors.textMuted}
          style={styles.notesInput}
          multiline
          textAlignVertical="top"
        />

        <Text style={styles.sectionLabel}>PHOTO (OPTIONAL)</Text>
        <Pressable style={styles.photoBtn} onPress={handlePickPhoto}>
          <Ionicons name="camera-outline" size={18} color={colors.primary} />
          <Text style={styles.photoBtnText}>{photoUri ? "Retake photo" : "Add visit photo"}</Text>
        </Pressable>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.photoPreview} resizeMode="cover" />
        ) : null}

        <Pressable
          style={[
            styles.submitBtn,
            (saving || !location || inPlotStatus === "outside") && styles.submitBtnDisabled,
          ]}
          onPress={handleSubmit}
          disabled={saving || !location || inPlotStatus === "outside"}
        >
          {saving ? (
            <ActivityIndicator color={colors.surface} />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={20} color={colors.surface} />
              <Text style={styles.submitBtnText}>Log visit</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 28 },
  emptyTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: "center" },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.screenPaddingBottom + 24,
    gap: 10,
  },
  gpsCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  gpsHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  gpsIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  gpsBody: { flex: 1, gap: 2 },
  gpsTitle: { fontSize: 14, fontWeight: "700", color: colors.text },
  gpsMeta: { fontSize: 12, fontWeight: "500", color: colors.textMuted },
  gpsError: { fontSize: 12, color: colors.atRisk, marginTop: 10, lineHeight: 17 },
  gpsOk: { fontSize: 12, color: colors.healthy, marginTop: 10, lineHeight: 17 },
  gpsMetaInline: { fontSize: 12, color: colors.textMuted, marginTop: 10, lineHeight: 17 },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginTop: 6,
  },
  plotRow: { gap: 8, paddingBottom: 4 },
  plotChip: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  plotChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  plotChipText: { fontSize: 13, fontWeight: "700", color: colors.text },
  plotChipTextActive: { color: colors.surface },
  treeChip: {
    backgroundColor: colors.surface,
    borderRadius: radii.badge,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  treeChipActive: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  treeChipText: { fontSize: 12, fontWeight: "700", color: colors.text },
  treeChipTextActive: { color: colors.surface },
  treePreview: {
    backgroundColor: colors.mintSoft,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  treePreviewTag: { fontSize: 16, fontWeight: "800", color: colors.primaryDark },
  treePreviewMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  scoreRow: { flexDirection: "row", gap: 8 },
  scoreChip: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: radii.input,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  scoreChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  scoreChipText: { fontSize: 16, fontWeight: "800", color: colors.text },
  scoreChipTextActive: { color: colors.surface },
  scoreHint: { fontSize: 11, color: colors.textMuted, marginTop: -4 },
  notesInput: {
    minHeight: 88,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    fontSize: 14,
    color: colors.text,
  },
  photoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.mintSoft,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  photoBtnText: { fontSize: 14, fontWeight: "700", color: colors.primary },
  photoPreview: {
    width: "100%",
    height: 160,
    borderRadius: radii.input,
    backgroundColor: colors.border,
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.input,
    paddingVertical: 16,
    marginTop: 8,
    ...shadows.card,
  },
  submitBtnDisabled: { opacity: 0.55 },
  submitBtnText: { fontSize: 16, fontWeight: "800", color: colors.surface },
});
