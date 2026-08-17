import { useCallback, useMemo, useState, type ComponentProps } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { openTreeScan } from "../../../lib/plantDoctorRoutes";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HubScreenHeader } from "../../../components/HubScreenHeader";
import {
  buildAssessment,
  buildEligibilityChecks,
  PHASE_LABELS,
  URGENCY_LABELS,
  type EligibilityCheck,
  type InoculationAssessment,
  type InoculationTreeProfile,
} from "../../../constants/inoculationAI";
import { getSpeciesById } from "../../../constants/speciesReferenceImages";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { api } from "../../../lib/api";
import {
  buildStewardInoculationTrees,
  getStewardInoculationTreeById,
} from "../../../lib/inoculationCandidates";
import {
  getInoculationTreeLabel,
  getUserInoculationTreeById,
  loadMergedScanHistory,
  scanTreeTagForRescan,
} from "../../../lib/inoculationUserTrees";
import { getAccurateCoords } from "../../../lib/location";
import type { ScanHistoryEntry } from "../../../lib/scanHistory";
import {
  INOCULATION_ACTION_TOAST_EXPANDED_HEIGHT,
  InoculationActionToast,
} from "../../../components/inoculation/InoculationActionToast";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

const HEALTH_COLORS = {
  healthy: colors.healthy,
  monitoring: colors.monitoring,
  at_risk: colors.atRisk,
};

export default function InoculationAssessScreen() {
  const insets = useSafeAreaInsets();
  const { user, accessToken } = useAuth();
  const { treeId } = useLocalSearchParams<{ treeId: string }>();
  const [scanHistory, setScanHistory] = useState<ScanHistoryEntry[]>([]);
  const [stewardTrees, setStewardTrees] = useState<InoculationTreeProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [logging, setLogging] = useState(false);
  const [batchId, setBatchId] = useState("");
  const [logNotes, setLogNotes] = useState("");
  const [showLogForm, setShowLogForm] = useState(false);

  const isRegularUser = user?.role === "USER";
  const isSteward = user?.role === "STEWARD";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isRegularUser) {
        const merged = await loadMergedScanHistory(accessToken);
        setScanHistory(merged);
        return;
      }
      if (isSteward && accessToken) {
        const [candidates, inoculations] = await Promise.all([
          api.getInoculationCandidates(accessToken),
          api.getInoculations(accessToken).catch(() => ({ inoculations: [] })),
        ]);
        setStewardTrees(
          buildStewardInoculationTrees(candidates.trees, inoculations.inoculations),
        );
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken, isRegularUser, isSteward]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const tree = useMemo(() => {
    if (!treeId) return undefined;
    if (isRegularUser) {
      return getUserInoculationTreeById(scanHistory, treeId);
    }
    return getStewardInoculationTreeById(stewardTrees, treeId);
  }, [isRegularUser, scanHistory, stewardTrees, treeId]);

  const assessment = useMemo(
    () => (tree ? buildAssessment(tree) : undefined),
    [tree],
  );

  const checks = useMemo(
    () => (tree ? buildEligibilityChecks(tree) : []),
    [tree],
  );

  const inoculationPhoto = useMemo(() => {
    const species = getSpeciesById("aquilaria");
    return species?.photos.find((p) => p.id === "inoculation");
  }, []);

  async function handleLogInoculation() {
    if (!accessToken || !tree || !isSteward) return;

    setLogging(true);
    try {
      const coords = await getAccurateCoords({ timeoutMs: 8000 });
      if (!coords) {
        Alert.alert("GPS unavailable", "Could not confirm your location. Try again outdoors.");
        return;
      }
      if (coords.accuracyMeters != null && coords.accuracyMeters > 50) {
        Alert.alert(
          "GPS too imprecise",
          "Inoculation logging requires GPS accuracy of 50 m or better.",
        );
        return;
      }

      await api.createInoculation(accessToken, {
        treeId: tree.treeId,
        lat: coords.lat,
        lng: coords.lng,
        compoundBatch: batchId.trim() || undefined,
        method: "Phialophora parasitica drill inoculation",
        resinPhase: "ACTIVE_INDUCTION",
        notes: logNotes.trim() || undefined,
      });

      Alert.alert("Inoculation logged", `${getInoculationTreeLabel(tree)} was recorded.`);
      setShowLogForm(false);
      setBatchId("");
      setLogNotes("");
      await loadData();
    } catch (error) {
      Alert.alert(
        "Could not log inoculation",
        error instanceof Error ? error.message : "Try again.",
      );
    } finally {
      setLogging(false);
    }
  }

  if (loading) {
    return (
      <View style={[styles.root, styles.center]}>
        <LinearGradient
          colors={["#FAF8FF", colors.background, "#F3EDFF"]}
          style={StyleSheet.absoluteFill}
        />
        <ActivityIndicator size="large" color="#7C3AED" />
      </View>
    );
  }

  if (!tree || !assessment) {
    return (
      <View style={[styles.root, styles.center]}>
        <LinearGradient
          colors={["#FAF8FF", colors.background, "#F3EDFF"]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.emptyIconWrap}>
          <Ionicons name="flask-outline" size={32} color="#7C3AED" />
        </View>
        <Text style={styles.emptyTitle}>Tree not found</Text>
        <Text style={styles.emptyText}>
          {isSteward
            ? "This tree may no longer be eligible or assigned to your plots."
            : "This assessment may have been removed from your scan history."}
        </Text>
        <Pressable
          style={({ pressed }) => [styles.emptyBtn, pressed && styles.pressed]}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={16} color={colors.surface} />
          <Text style={styles.emptyBtnText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const treeData = tree;
  const assessmentData = assessment;
  const healthColor = HEALTH_COLORS[treeData.healthStatus];
  const treeLabel = getInoculationTreeLabel(treeData);

  function handleFlashProtocol() {
    Alert.alert(
      "Current protocol",
      `${assessmentData.compoundPrep}\n\n${assessmentData.recommendation}`,
    );
  }

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["#FAF8FF", colors.background, "#F3EDFF"]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      <HubScreenHeader
        icon="flask-outline"
        title={treeLabel}
        subtitle={`${treeData.plot} · ${PHASE_LABELS[treeData.phase]}`}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: insets.bottom + INOCULATION_ACTION_TOAST_EXPANDED_HEIGHT + 16,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <LinearGradient
          colors={["#FFFFFF", "#FAF8FF"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          {tree.scanPhotoUri ? (
            <View style={styles.scanPhotoWrap}>
              <Image
                source={{ uri: tree.scanPhotoUri }}
                style={styles.scanPhoto}
                resizeMode="cover"
              />
              <LinearGradient
                colors={["transparent", "rgba(91, 33, 182, 0.28)"]}
                style={styles.scanPhotoGradient}
              />
              {tree.barkPhotoUri ? (
                <Image
                  source={{ uri: tree.barkPhotoUri }}
                  style={styles.barkPhotoThumb}
                  resizeMode="cover"
                />
              ) : null}
            </View>
          ) : null}
          <View style={styles.heroTop}>
            <LinearGradient
              colors={["#F5F3FF", "#EDE9FE"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.phaseBadge}
            >
              <Ionicons name="flask-outline" size={12} color="#7C3AED" />
              <Text style={styles.phaseBadgeText}>{PHASE_LABELS[tree.phase]}</Text>
            </LinearGradient>
            <LinearGradient
              colors={urgencyGradient(assessment.urgency)}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.urgencyBadge}
            >
              <Text style={[styles.urgencyText, urgencyTextStyle(assessment.urgency)]}>
                {URGENCY_LABELS[assessment.urgency]}
              </Text>
            </LinearGradient>
          </View>
          {tree.phase === "pre" ? (
            <Text style={styles.windowCountdown}>
              Window opens {tree.windowOpen}
              {tree.daysTil < 100 ? ` · ${tree.daysTil} days` : ""}
            </Text>
          ) : tree.lastInoculation ? (
            <Text style={styles.windowCountdown}>
              Last inoculation: {tree.lastInoculation}
            </Text>
          ) : null}
          <View style={styles.heroStats}>
            <HeroStat label="Health" value={`${tree.healthScore}%`} color={healthColor} tint="green" />
            <View style={styles.heroStatDivider} />
            <HeroStat label="DBH" value={`${tree.dbhCm} cm`} tint="purple" />
            <View style={styles.heroStatDivider} />
            <HeroStat label="Age" value={`${tree.ageYears} yr`} tint="amber" />
          </View>
        </LinearGradient>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>Eligibility checklist</Text>
        </View>
        <LinearGradient
          colors={["#FFFFFF", "#F8FCF9"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
          {checks.map((check, i) => (
            <EligibilityRow
              key={check.label}
              check={check}
              isLast={i === checks.length - 1}
            />
          ))}
        </LinearGradient>

        <LinearGradient
          colors={["#1B4332", "#2D6A4F", "#40916C"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.aiRecoCard}
        >
          <View style={styles.aiRecoDecor} pointerEvents="none">
            <View style={styles.aiRecoOrb} />
          </View>
          <View style={styles.aiRecoHeader}>
            <View style={styles.aiIconWrap}>
              <Ionicons name="sparkles" size={16} color={colors.surface} />
            </View>
            <Text style={styles.aiRecoTitle}>AI Recommendation</Text>
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.flashBtn,
              pressed && styles.pressed,
            ]}
            onPress={handleFlashProtocol}
            accessibilityRole="button"
            accessibilityLabel="Flash current protocol"
          >
            <Ionicons name="flash" size={16} color={colors.primaryDark} />
            <Text style={styles.flashBtnText}>Flash current protocol</Text>
          </Pressable>
          <Text style={styles.aiRecoBody}>{assessment.recommendation}</Text>
        </LinearGradient>

        <LinearGradient
          colors={["#FAF5FF", "#F5F3FF", "#EDE9FE"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.resinCard}
        >
          <Text style={styles.resinLabel}>Resin success probability</Text>
          <View style={styles.resinRow}>
            <LinearGradient
              colors={["#FFFFFF", "#F5F3FF"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.resinRing}
            >
              <Text style={styles.resinValue}>{assessment.resinSuccessPct}</Text>
              <Text style={styles.resinUnit}>%</Text>
            </LinearGradient>
            <Text style={styles.resinSub}>
              {assessment.eligible
                ? "Estimated induction success at current health and trunk metrics."
                : "Low until eligibility criteria are met."}
            </Text>
          </View>
        </LinearGradient>

        <LinearGradient
          colors={["#F3FAF6", "#E8F5EC"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.compoundCard}
        >
          <View style={styles.compoundIconWrap}>
            <Ionicons name="flask" size={18} color={colors.primary} />
          </View>
          <View style={styles.compoundBody}>
            <Text style={styles.compoundTitle}>Compound prep</Text>
            <Text style={styles.compoundText}>{assessment.compoundPrep}</Text>
          </View>
        </LinearGradient>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>Protocol steps</Text>
        </View>
        {assessment.protocolSteps.map((step) => (
          <LinearGradient
            key={step.step}
            colors={["#FFFFFF", "#FAF8FF"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.stepCard}
          >
            <LinearGradient
              colors={["#F5F3FF", "#EDE9FE"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.stepNum}
            >
              <Text style={styles.stepNumText}>{step.step}</Text>
            </LinearGradient>
            <View style={styles.stepBody}>
              <Text style={styles.stepTitle}>{step.title}</Text>
              <Text style={styles.stepText}>{step.body}</Text>
            </View>
          </LinearGradient>
        ))}

        {isSteward && showLogForm ? (
          <LinearGradient
            colors={["#FFFFFF", "#FFF7E8"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logCard}
          >
            <Text style={styles.logTitle}>Log inoculation</Text>
            <Text style={styles.logHint}>
              Records GPS, batch, and ACTIVE_INDUCTION phase for this tree.
            </Text>
            <TextInput
              value={batchId}
              onChangeText={setBatchId}
              placeholder="Compound batch ID (optional)"
              placeholderTextColor={colors.textMuted}
              style={styles.logInput}
              autoCapitalize="characters"
            />
            <TextInput
              value={logNotes}
              onChangeText={setLogNotes}
              placeholder="Notes (optional)"
              placeholderTextColor={colors.textMuted}
              style={[styles.logInput, styles.logNotes]}
              multiline
              textAlignVertical="top"
            />
            <View style={styles.logActions}>
              <Pressable
                style={({ pressed }) => [styles.logCancel, pressed && styles.pressed]}
                onPress={() => setShowLogForm(false)}
              >
                <Text style={styles.logCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.logSubmit,
                  (logging || !assessment.eligible) && styles.logSubmitDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={() => void handleLogInoculation()}
                disabled={logging || !assessment.eligible}
              >
                {logging ? (
                  <ActivityIndicator color={colors.surface} />
                ) : (
                  <Text style={styles.logSubmitText}>Submit log</Text>
                )}
              </Pressable>
            </View>
          </LinearGradient>
        ) : null}

        {inoculationPhoto ? (
          <Pressable
            style={({ pressed }) => [pressed && styles.pressed]}
            onPress={() =>
              router.push({
                pathname: "/(app)/native-images/[species]",
                params: { species: "aquilaria" },
              })
            }
            accessibilityRole="button"
          >
            <LinearGradient
              colors={["#FFFFFF", "#F3FAF6"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.refCard}
            >
              <Image
                source={inoculationPhoto.source}
                style={styles.refImage}
                resizeMode="cover"
              />
              <View style={styles.refBody}>
                <Text style={styles.refTitle}>Inoculation reference</Text>
                <Text style={styles.refSub}>
                  View Agarwood wound-site photos in Native Images
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.primaryLight} />
            </LinearGradient>
          </Pressable>
        ) : null}
      </ScrollView>

      <InoculationActionToast
        bottomInset={insets.bottom}
        onRunScan={() => {
          const tag = scanTreeTagForRescan(tree) ?? tree.displayId;
          openTreeScan(tag ? { treeTag: tag } : undefined);
        }}
        onCropIntelligence={() => router.push("/(app)/species-aquilaria")}
        onLogInoculation={
          isSteward
            ? () => {
                if (!assessment.eligible) {
                  Alert.alert(
                    "Not eligible yet",
                    "Resolve eligibility checklist items before logging an inoculation.",
                  );
                  return;
                }
                setShowLogForm(true);
              }
            : undefined
        }
      />
    </View>
  );
}

function urgencyGradient(urgency: InoculationAssessment["urgency"]): readonly [string, string] {
  switch (urgency) {
    case "ready":
      return ["#FDECEA", "#FECACA"];
    case "soon":
      return ["#FEF9E7", "#FEF3C7"];
    case "wait":
      return ["#F3FAF6", "#E8F5EC"];
    default:
      return ["#F5F3FF", "#EDE9FE"];
  }
}

function urgencyTextStyle(urgency: InoculationAssessment["urgency"]) {
  switch (urgency) {
    case "ready":
      return { color: colors.atRisk };
    case "soon":
      return { color: colors.monitoring };
    case "wait":
      return { color: colors.textMuted };
    default:
      return { color: colors.primary };
  }
}

function HeroStat({
  label,
  value,
  color,
  tint,
}: {
  label: string;
  value: string;
  color?: string;
  tint: "green" | "purple" | "amber";
}) {
  const bg =
    tint === "purple"
      ? "rgba(245, 243, 255, 0.82)"
      : tint === "amber"
        ? "rgba(255, 252, 245, 0.82)"
        : "rgba(243, 250, 246, 0.82)";

  return (
    <View style={[styles.heroStat, { backgroundColor: bg }]}>
      <Text style={[styles.heroStatValue, color ? { color } : null]}>{value}</Text>
      <Text style={styles.heroStatLabel}>{label}</Text>
    </View>
  );
}

function EligibilityRow({
  check,
  isLast,
}: {
  check: EligibilityCheck;
  isLast: boolean;
}) {
  const icon: IoniconName = check.passed ? "checkmark-circle" : "close-circle";
  const iconColor = check.passed ? colors.healthy : colors.atRisk;
  const bg = check.passed ? "#E6F7EF" : "#FDECEA";

  return (
    <View style={[styles.checkRow, !isLast && styles.checkRowBorder]}>
      <View style={[styles.checkIconWrap, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <View style={styles.checkBody}>
        <Text style={styles.checkLabel}>{check.label}</Text>
        <Text style={[styles.checkDetail, { color: iconColor }]}>{check.detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 10,
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 14,
    gap: layout.cardGap,
  },
  heroCard: {
    borderRadius: radii.card,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.36)",
    ...shadows.card,
  },
  scanPhotoWrap: {
    position: "relative",
    borderRadius: radii.input,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.32)",
  },
  scanPhoto: {
    width: "100%",
    height: 168,
    backgroundColor: colors.mintSoft,
  },
  scanPhotoGradient: {
    ...StyleSheet.absoluteFill,
  },
  barkPhotoThumb: {
    position: "absolute",
    right: 10,
    bottom: 10,
    width: 56,
    height: 56,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.mintSoft,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  phaseBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.42)",
  },
  phaseBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#7C3AED",
  },
  urgencyBadge: {
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.36)",
  },
  urgencyText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  windowCountdown: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  heroStats: {
    flexDirection: "row",
    gap: 8,
    paddingTop: 4,
  },
  heroStat: {
    flex: 1,
    alignItems: "center",
    gap: 3,
    borderRadius: radii.input,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.22)",
  },
  heroStatDivider: {
    width: 1,
    alignSelf: "stretch",
    backgroundColor: "rgba(216, 180, 254, 0.22)",
    marginVertical: 8,
  },
  heroStatValue: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
  },
  heroStatLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textMuted,
  },
  sectionHeader: {
    marginBottom: -4,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  card: {
    borderRadius: radii.card,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.36)",
    ...shadows.card,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  checkRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  checkIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  checkBody: {
    flex: 1,
    gap: 2,
  },
  checkLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  checkDetail: {
    fontSize: 11,
  },
  aiRecoCard: {
    borderRadius: radii.card,
    padding: 18,
    gap: 12,
    overflow: "hidden",
    ...shadows.button,
  },
  aiRecoDecor: {
    ...StyleSheet.absoluteFill,
  },
  aiRecoOrb: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255,255,255,0.08)",
    top: -40,
    right: -30,
  },
  aiRecoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    zIndex: 1,
  },
  aiIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  aiRecoTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.surface,
  },
  flashBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radii.button,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignSelf: "flex-start",
    zIndex: 1,
  },
  flashBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  aiRecoBody: {
    fontSize: 13,
    color: "rgba(255,255,255,0.85)",
    lineHeight: 19,
    zIndex: 1,
  },
  resinCard: {
    borderRadius: radii.card,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.48)",
    ...shadows.card,
  },
  resinLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6D28D9",
    letterSpacing: 0.3,
  },
  resinRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  resinRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: "#9B6FD4",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    flexShrink: 0,
  },
  resinValue: {
    fontSize: 22,
    fontWeight: "800",
    color: "#7C3AED",
  },
  resinUnit: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textMuted,
    marginTop: 4,
  },
  resinSub: {
    flex: 1,
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  compoundCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.48)",
  },
  compoundIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.72)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.42)",
  },
  compoundBody: {
    flex: 1,
    gap: 4,
  },
  compoundTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  compoundText: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  stepCard: {
    flexDirection: "row",
    gap: 12,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.32)",
    ...shadows.badge,
  },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.42)",
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#7C3AED",
  },
  stepBody: {
    flex: 1,
    gap: 4,
  },
  stepTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  stepText: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  logCard: {
    borderRadius: radii.card,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.55)",
    ...shadows.card,
  },
  logTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  logHint: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  logInput: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  logNotes: {
    minHeight: 72,
  },
  logActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  logCancel: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: radii.button,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  logCancelText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  logSubmit: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: radii.button,
    backgroundColor: "#7C3AED",
  },
  logSubmitDisabled: {
    opacity: 0.55,
  },
  logSubmitText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.surface,
  },
  refCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radii.card,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.42)",
    ...shadows.card,
  },
  refImage: {
    width: 72,
    height: 72,
  },
  refBody: {
    flex: 1,
    gap: 3,
    paddingVertical: 10,
  },
  refTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  refSub: {
    fontSize: 11,
    color: colors.textMuted,
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: "#F5F3FF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.42)",
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.text,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 18,
    maxWidth: 280,
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radii.button,
    backgroundColor: "#7C3AED",
    ...shadows.button,
  },
  emptyBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.surface,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
