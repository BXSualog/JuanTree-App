import { useCallback, useMemo, useState, type ComponentProps } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { openTreeScan } from "../../../lib/plantDoctorRoutes";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenHeader } from "../../../components/ScreenHeader";
import {
  buildAssessment,
  buildEligibilityChecks,
  getTreeById,
  PHASE_LABELS,
  URGENCY_LABELS,
  type EligibilityCheck,
  type InoculationAssessment,
} from "../../../constants/inoculationAI";
import { getSpeciesById } from "../../../constants/speciesReferenceImages";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import {
  getInoculationTreeLabel,
  getUserInoculationTreeById,
  loadMergedScanHistory,
  scanTreeTagForRescan,
} from "../../../lib/inoculationUserTrees";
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

  const isRegularUser = user?.role === "USER";

  const loadScans = useCallback(async () => {
    if (!isRegularUser) return;
    const merged = await loadMergedScanHistory(accessToken);
    setScanHistory(merged);
  }, [accessToken, isRegularUser]);

  useFocusEffect(
    useCallback(() => {
      void loadScans();
    }, [loadScans]),
  );

  const tree = useMemo(() => {
    if (!treeId) return undefined;
    if (isRegularUser) {
      return getUserInoculationTreeById(scanHistory, treeId);
    }
    return getTreeById(treeId);
  }, [isRegularUser, scanHistory, treeId]);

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

  if (!tree || !assessment) {
    return (
      <View style={styles.root}>
        <ScreenHeader
          title="Inoculation AI"
          subtitle="Tree not found"
          showBrand={false}
          showNotifications={false}
          showProfile={false}
          showBack
        />
        <View style={[styles.center, styles.emptyWrap]}>
          <Text style={styles.emptyTitle}>Tree not found</Text>
          <Pressable
            style={({ pressed }) => [styles.linkBtn, pressed && styles.pressed]}
            onPress={() => router.back()}
          >
            <Text style={styles.linkBtnText}>Go back</Text>
          </Pressable>
        </View>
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
      <ScreenHeader
        eyebrow="Inoculation AI"
        title={treeLabel}
        subtitle={`${treeData.plot} · ${PHASE_LABELS[treeData.phase]}`}
        showBrand={false}
        showNotifications={false}
        showProfile={false}
        showBack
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
        <View style={styles.heroCard}>
          {tree.scanPhotoUri ? (
            <View style={styles.scanPhotoWrap}>
              <Image
                source={{ uri: tree.scanPhotoUri }}
                style={styles.scanPhoto}
                resizeMode="cover"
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
            <View style={[styles.phaseBadge, { backgroundColor: colors.mint }]}>
              <Ionicons name="flask-outline" size={12} color={colors.primary} />
              <Text style={styles.phaseBadgeText}>{PHASE_LABELS[tree.phase]}</Text>
            </View>
            <View style={[styles.urgencyBadge, urgencyStyle(assessment.urgency)]}>
              <Text style={[styles.urgencyText, urgencyTextStyle(assessment.urgency)]}>
                {URGENCY_LABELS[assessment.urgency]}
              </Text>
            </View>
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
            <HeroStat label="Health" value={`${tree.healthScore}%`} color={healthColor} />
            <HeroStat label="DBH" value={`${tree.dbhCm} cm`} />
            <HeroStat label="Age" value={`${tree.ageYears} yr`} />
          </View>
        </View>

        <Text style={styles.sectionLabel}>ELIGIBILITY CHECKLIST</Text>
        <View style={styles.card}>
          {checks.map((check, i) => (
            <EligibilityRow
              key={check.label}
              check={check}
              isLast={i === checks.length - 1}
            />
          ))}
        </View>

        <View style={styles.aiRecoCard}>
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
            <Ionicons name="flash" size={16} color={colors.surface} />
            <Text style={styles.flashBtnText}>Flash current protocol</Text>
          </Pressable>
          <Text style={styles.aiRecoBody}>{assessment.recommendation}</Text>
        </View>

        <View style={styles.resinCard}>
          <Text style={styles.resinLabel}>Resin success probability</Text>
          <View style={styles.resinRow}>
            <View style={styles.resinRing}>
              <Text style={styles.resinValue}>{assessment.resinSuccessPct}</Text>
              <Text style={styles.resinUnit}>%</Text>
            </View>
            <Text style={styles.resinSub}>
              {assessment.eligible
                ? "Estimated induction success at current health and trunk metrics."
                : "Low until eligibility criteria are met."}
            </Text>
          </View>
        </View>

        <View style={styles.compoundCard}>
          <Ionicons name="flask" size={18} color={colors.primary} />
          <View style={styles.compoundBody}>
            <Text style={styles.compoundTitle}>Compound prep</Text>
            <Text style={styles.compoundText}>{assessment.compoundPrep}</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>PROTOCOL STEPS</Text>
        {assessment.protocolSteps.map((step) => (
          <View key={step.step} style={styles.stepCard}>
            <View style={styles.stepNum}>
              <Text style={styles.stepNumText}>{step.step}</Text>
            </View>
            <View style={styles.stepBody}>
              <Text style={styles.stepTitle}>{step.title}</Text>
              <Text style={styles.stepText}>{step.body}</Text>
            </View>
          </View>
        ))}

        {inoculationPhoto ? (
          <Pressable
            style={({ pressed }) => [styles.refCard, pressed && styles.pressed]}
            onPress={() =>
              router.push({
                pathname: "/(app)/native-images/[species]",
                params: { species: "aquilaria" },
              })
            }
            accessibilityRole="button"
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
          </Pressable>
        ) : null}
      </ScrollView>

      <InoculationActionToast
        bottomInset={insets.bottom}
        onRunScan={() => {
          const tag = scanTreeTagForRescan(tree);
          openTreeScan(tag ? { treeTag: tag } : undefined);
        }}
        onCropIntelligence={() => router.push("/(app)/species-aquilaria")}
      />
    </View>
  );
}

function urgencyStyle(urgency: InoculationAssessment["urgency"]) {
  switch (urgency) {
    case "ready":
      return { backgroundColor: "#FDECEA" };
    case "soon":
      return { backgroundColor: "#FEF9E7" };
    case "wait":
      return { backgroundColor: colors.mintSoft };
    default:
      return { backgroundColor: colors.mint };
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
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <View style={styles.heroStat}>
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
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  emptyWrap: {
    flex: 1,
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    gap: layout.cardGap,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 16,
    gap: 12,
    ...shadows.card,
  },
  scanPhotoWrap: {
    position: "relative",
    borderRadius: radii.input,
    overflow: "hidden",
  },
  scanPhoto: {
    width: "100%",
    height: 168,
    backgroundColor: colors.mintSoft,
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
  },
  phaseBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  urgencyBadge: {
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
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
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
  },
  heroStat: {
    flex: 1,
    alignItems: "center",
    gap: 3,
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
  sectionLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.3,
    color: colors.textMuted,
    marginBottom: -4,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 14,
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
    backgroundColor: colors.primaryDark,
    borderRadius: radii.card,
    padding: 18,
    gap: 12,
    ...shadows.button,
  },
  aiRecoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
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
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignSelf: "flex-start",
  },
  flashBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.surface,
  },
  aiRecoBody: {
    fontSize: 13,
    color: "rgba(255,255,255,0.85)",
    lineHeight: 19,
  },
  resinCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 16,
    gap: 12,
    ...shadows.card,
  },
  resinLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
    letterSpacing: 0.5,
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
    borderWidth: 4,
    borderColor: "#9B6FD4",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    flexShrink: 0,
  },
  resinValue: {
    fontSize: 22,
    fontWeight: "800",
    color: "#9B6FD4",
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
    backgroundColor: colors.mintSoft,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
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
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 14,
    ...shadows.badge,
  },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.mint,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.primaryDark,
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
  refCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    overflow: "hidden",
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
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  linkBtn: {
    padding: 10,
  },
  linkBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.primaryLight,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
