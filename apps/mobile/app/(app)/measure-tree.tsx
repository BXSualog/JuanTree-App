import { useCallback, useEffect, useMemo, useState } from "react";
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
import { openTreeScan } from "../../lib/plantDoctorRoutes";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import type { TreeStatus } from "@aquillarai/shared";
import { getTreeStatusLabel } from "@aquillarai/shared";
import { ScreenHeader } from "../../components/ScreenHeader";
import { colors, layout, radii } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { api } from "../../lib/api";
import { getAccurateCoords } from "../../lib/location";

const STATUSES: TreeStatus[] = ["HEALTHY", "MONITORING", "AT_RISK", "DEAD"];
const HEALTH_SCORES = [1, 2, 3, 4, 5] as const;

function parseParam(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function parseNumber(value: string): number | undefined {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export default function MeasureTreeScreen() {
  const { accessToken } = useAuth();
  const params = useLocalSearchParams<{
    treeId?: string;
    plotId?: string;
    tag?: string;
    heightM?: string;
    diameterCm?: string;
    canopySizeM?: string;
    healthScore?: string;
    status?: string;
  }>();

  const treeId = parseParam(params.treeId);
  const [tagInput, setTagInput] = useState(parseParam(params.tag) ?? "");
  const [heightM, setHeightM] = useState(parseParam(params.heightM) ?? "");
  const [diameterCm, setDiameterCm] = useState(parseParam(params.diameterCm) ?? "");
  const [canopySizeM, setCanopySizeM] = useState(parseParam(params.canopySizeM) ?? "");
  const [soilMoisture, setSoilMoisture] = useState("3");
  const [healthScore, setHealthScore] = useState(
    Number.parseInt(parseParam(params.healthScore) ?? "4", 10) || 4,
  );
  const [status, setStatus] = useState<TreeStatus>(
    (parseParam(params.status) as TreeStatus) ?? "HEALTHY",
  );
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [treeLabel, setTreeLabel] = useState(parseParam(params.tag) ?? "Tree");

  useEffect(() => {
    if (!accessToken || !treeId) return;
    api
      .lookupStewardTreeByTag(accessToken, parseParam(params.tag) ?? "")
      .catch(() => null)
      .then((data) => {
        if (data?.tree) {
          setTreeLabel(data.tree.tag);
          if (!params.heightM && data.tree.height) {
            const num = parseFloat(data.tree.height);
            if (!Number.isNaN(num)) setHeightM(String(num));
          }
        }
      });
  }, [accessToken, treeId, params.tag, params.heightM]);

  const tagDisplay = useMemo(() => treeLabel, [treeLabel]);

  async function handleSave() {
    if (!accessToken) return;

    let resolvedTreeId = treeId;
    if (!resolvedTreeId && tagInput.trim()) {
      try {
        const lookup = await api.lookupStewardTreeByTag(accessToken, tagInput.trim());
        resolvedTreeId = lookup.tree.id;
      } catch {
        Alert.alert("Tree not found", "Enter a valid tag on your assigned plots.");
        return;
      }
    }

    if (!resolvedTreeId) {
      Alert.alert("Tree required", "Enter a tree tag or open this screen from a tree pin.");
      return;
    }

    const coords = await getAccurateCoords({ timeoutMs: 8000 });
    setSaving(true);
    try {
      await api.updateStewardTree(accessToken, resolvedTreeId, {
        heightM: parseNumber(heightM),
        diameterCm: parseNumber(diameterCm),
        canopySizeM: parseNumber(canopySizeM),
        soilMoistureLevel: Number.parseInt(soilMoisture, 10) || undefined,
        status,
        healthScore,
        notes: notes.trim() || undefined,
        lat: coords?.lat,
        lng: coords?.lng,
        accuracyM: coords?.accuracyMeters ?? undefined,
      });
      Alert.alert("Saved", `${tagDisplay} measurements updated.`, [
        { text: "Done", onPress: () => router.back() },
      ]);
    } catch (error) {
      Alert.alert("Save failed", error instanceof Error ? error.message : "Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title="Measure tree"
        subtitle={tagDisplay}
        showBrand={false}
        showNotifications={false}
        showProfile={false}
        showBack
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {treeId ? (
          <Pressable
            style={({ pressed }) => [styles.scanLink, pressed && styles.pressed]}
            onPress={() =>
              openTreeScan({
                treeId,
                treeTag: tagInput.trim() || parseParam(params.tag),
                plotId: parseParam(params.plotId),
              })
            }
          >
            <Ionicons name="medkit-outline" size={18} color={colors.primary} />
            <View style={styles.scanLinkBody}>
              <Text style={styles.scanLinkTitle}>Scan with Dr Juan</Text>
              <Text style={styles.scanLinkSub}>Run AI health check for this tree</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </Pressable>
        ) : null}
        {!treeId ? (
          <>
            <Text style={styles.sectionLabel}>TREE TAG</Text>
            <TextInput
              style={styles.input}
              value={tagInput}
              onChangeText={setTagInput}
              placeholder="JT-0001"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="characters"
            />
          </>
        ) : null}
        <Text style={styles.sectionLabel}>DIMENSIONS</Text>
        <View style={styles.row}>
          <Field label="Height (m)" value={heightM} onChangeText={setHeightM} />
          <Field label="DBH (cm)" value={diameterCm} onChangeText={setDiameterCm} />
        </View>
        <Field label="Canopy width (m)" value={canopySizeM} onChangeText={setCanopySizeM} />

        <Text style={styles.sectionLabel}>SOIL MOISTURE (1–5)</Text>
        <View style={styles.chipRow}>
          {[1, 2, 3, 4, 5].map((level) => (
            <Pressable
              key={level}
              style={[styles.chip, soilMoisture === String(level) && styles.chipActive]}
              onPress={() => setSoilMoisture(String(level))}
            >
              <Text style={[styles.chipText, soilMoisture === String(level) && styles.chipTextActive]}>
                {level}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionLabel}>HEALTH SCORE</Text>
        <View style={styles.chipRow}>
          {HEALTH_SCORES.map((score) => (
            <Pressable
              key={score}
              style={[styles.chip, healthScore === score && styles.chipActive]}
              onPress={() => setHealthScore(score)}
            >
              <Text style={[styles.chipText, healthScore === score && styles.chipTextActive]}>
                {score}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionLabel}>STATUS</Text>
        <View style={styles.chipRow}>
          {STATUSES.map((s) => (
            <Pressable
              key={s}
              style={[styles.statusChip, status === s && styles.chipActive]}
              onPress={() => setStatus(s)}
            >
              <Text style={[styles.statusChipText, status === s && styles.chipTextActive]}>
                {getTreeStatusLabel(s)}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionLabel}>NOTES</Text>
        <TextInput
          style={styles.notesInput}
          value={notes}
          onChangeText={setNotes}
          placeholder="Optional field notes"
          placeholderTextColor={colors.textMuted}
          multiline
        />

        <Pressable
          style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={colors.surface} />
          ) : (
            <>
              <Ionicons name="save-outline" size={18} color={colors.surface} />
              <Text style={styles.saveBtnText}>Save measurements</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  value,
  onChangeText,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        keyboardType="decimal-pad"
        placeholder="—"
        placeholderTextColor={colors.textMuted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.screenPaddingBottom + 24,
    gap: 12,
  },
  scanLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 4,
  },
  scanLinkBody: { flex: 1, gap: 2 },
  scanLinkTitle: { fontSize: 14, fontWeight: "800", color: colors.text },
  scanLinkSub: { fontSize: 12, color: colors.textMuted },
  pressed: { opacity: 0.85 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginTop: 8,
  },
  row: { flexDirection: "row", gap: 10 },
  field: { flex: 1, gap: 6 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minWidth: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.input,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: "700", color: colors.text },
  chipTextActive: { color: colors.surface },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.input,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusChipText: { fontSize: 11, fontWeight: "700", color: colors.text },
  notesInput: {
    minHeight: 88,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    fontSize: 14,
    color: colors.text,
    textAlignVertical: "top",
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 16,
    marginTop: 12,
  },
  saveBtnDisabled: { opacity: 0.7 },
  saveBtnText: { fontSize: 15, fontWeight: "800", color: colors.surface },
});
