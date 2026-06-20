import { useEffect, useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderTopPadding } from "../../lib/screenInsets";
import type { ComponentProps } from "react";
import type { TreeStatus } from "@juantreeph/shared";
import { shadows } from "../../constants/shadows";
import {
  findNativeSpecies,
  getSpeciesReferenceImage,
} from "../../constants/speciesReferenceImages";
import { colors, layout, radii } from "../../constants/theme";
import { FullScreenImageModal } from "../../components/FullScreenImageModal";
import { resolveScanPhotoUri } from "../../lib/scanSession";
import type {
  ScanDisease,
  ScanHealthStatus,
  ScanSeverity,
  TreeScanResult,
} from "../../lib/ai";
import { isLowConfidenceSpecies } from "../../lib/ai";
import { buildScanInoculationAssessment } from "../../lib/inoculationFromScan";
import { openTreeScan } from "../../lib/plantDoctorRoutes";
import { buildScanComparison, findPreviousScan } from "../../lib/scanCompare";
import { loadScanHistory } from "../../lib/scanHistory";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

type AnalysisSource = "camera" | "upload";

const PHOTO_PREVIEW: Record<
  AnalysisSource,
  { icon: IoniconName; label: string }
> = {
  camera: { icon: "camera-outline", label: "Your photo" },
  upload: { icon: "images-outline", label: "Your photo" },
};

const HEALTH_CONFIG: Record<
  ScanHealthStatus,
  {
    color: string;
    accent: string;
    borderColor: string;
    badgeBg: string;
    iconBg: string;
    orb: string;
    gradient: readonly [string, string, string];
    icon: IoniconName;
    label: string;
  }
> = {
  healthy: {
    color: "#2D6A4F",
    accent: "#74C69D",
    borderColor: "rgba(183, 228, 199, 0.55)",
    badgeBg: "rgba(255,255,255,0.78)",
    iconBg: "rgba(116, 198, 157, 0.22)",
    orb: "rgba(116, 198, 157, 0.18)",
    gradient: ["#F3FAF6", "#EAF7EF", "#E0F4EC"],
    icon: "heart-outline",
    label: "Healthy",
  },
  monitoring: {
    color: "#92600A",
    accent: "#FBBF24",
    borderColor: "rgba(253, 230, 138, 0.55)",
    badgeBg: "rgba(255,255,255,0.78)",
    iconBg: "rgba(251, 191, 36, 0.18)",
    orb: "rgba(251, 191, 36, 0.14)",
    gradient: ["#FFFCF5", "#FFF7E8", "#FEF3C7"],
    icon: "eye-outline",
    label: "Monitoring",
  },
  at_risk: {
    color: "#B45309",
    accent: "#F87171",
    borderColor: "rgba(254, 202, 202, 0.58)",
    badgeBg: "rgba(255,255,255,0.78)",
    iconBg: "rgba(248, 113, 113, 0.16)",
    orb: "rgba(248, 113, 113, 0.12)",
    gradient: ["#FFF9F9", "#FEF2F2", "#FEE2E2"],
    icon: "alert-circle-outline",
    label: "At Risk",
  },
};

const FOLIAGE_CHIPS = [
  {
    label: "Green",
    key: "greenRatio" as const,
    icon: "leaf-outline" as const,
    gradient: ["#F4FBF6", "#E6F7EF"] as const,
    accent: "#40916C",
    borderColor: "rgba(183, 228, 199, 0.52)",
    track: "rgba(116, 198, 157, 0.2)",
  },
  {
    label: "Chlorosis",
    key: "yellowRatio" as const,
    icon: "sunny-outline" as const,
    gradient: ["#FFFCF5", "#FEF9C3"] as const,
    accent: "#CA8A04",
    borderColor: "rgba(253, 230, 138, 0.48)",
    track: "rgba(251, 191, 36, 0.18)",
  },
  {
    label: "Necrosis",
    key: "brownRatio" as const,
    icon: "flame-outline" as const,
    gradient: ["#FFFAF6", "#FFEDD5"] as const,
    accent: "#EA580C",
    borderColor: "rgba(254, 215, 170, 0.52)",
    track: "rgba(251, 146, 60, 0.16)",
  },
  {
    label: "Canopy fill",
    key: "foliageDensity" as const,
    icon: "git-branch-outline" as const,
    gradient: ["#F4FAFF", "#E0F2FE"] as const,
    accent: "#0284C7",
    borderColor: "rgba(186, 230, 253, 0.55)",
    track: "rgba(56, 189, 248, 0.16)",
  },
];

const SEVERITY_CONFIG: Record<
  ScanSeverity,
  {
    color: string;
    bg: string;
    border: string;
    treatmentBg: string;
    treatmentBorder: string;
    label: string;
  }
> = {
  none: {
    color: colors.textMuted,
    bg: colors.mintSoft,
    border: "rgba(183, 228, 199, 0.4)",
    treatmentBg: "#F7FBF8",
    treatmentBorder: "rgba(183, 228, 199, 0.45)",
    label: "None",
  },
  mild: {
    color: "#92705A",
    bg: "#FFFCF7",
    border: "rgba(253, 230, 138, 0.45)",
    treatmentBg: "#FFFCF5",
    treatmentBorder: "rgba(253, 230, 138, 0.42)",
    label: "Mild",
  },
  moderate: {
    color: "#B45309",
    bg: "#FFFAF6",
    border: "rgba(254, 215, 170, 0.5)",
    treatmentBg: "#FFF8F0",
    treatmentBorder: "rgba(254, 215, 170, 0.48)",
    label: "Moderate",
  },
  severe: {
    color: "#C97070",
    bg: "#FFF9F9",
    border: "rgba(254, 202, 202, 0.5)",
    treatmentBg: "#FFF7F7",
    treatmentBorder: "rgba(254, 202, 202, 0.48)",
    label: "Severe",
  },
};

const SPECIES_THEME = {
  gradient: ["#FFFCF8", "#F5FAF7", "#ECF7F0"] as const,
  borderColor: "rgba(183, 228, 199, 0.5)",
  orb: "rgba(116, 198, 157, 0.13)",
  scanGradient: ["#F8FCFA", "#EFF8F3"] as const,
  scanBorder: "rgba(183, 228, 199, 0.38)",
  badgeGradient: ["#F3FAF6", "#E6F4EC"] as const,
  badgeBorder: "rgba(183, 228, 199, 0.45)",
  familyChip: {
    gradient: ["#F4FBF6", "#E6F7EF"] as const,
    border: "rgba(183, 228, 199, 0.48)",
    accent: "#40916C",
  },
  matchChip: {
    gradient: ["#F4FAFF", "#E0F2FE"] as const,
    border: "rgba(186, 230, 253, 0.5)",
    accent: "#0284C7",
  },
  fragranceGradient: ["#FFFBF5", "#FEF3C7"] as const,
  fragranceBorder: "rgba(253, 230, 138, 0.45)",
};

const CONDITIONS_THEME = {
  gradient: ["#F3FAF6", "#ECF7F0", "#E4F3EA"] as const,
  borderColor: "rgba(183, 228, 199, 0.52)",
  orb: "rgba(116, 198, 157, 0.14)",
  iconBg: "rgba(116, 198, 157, 0.18)",
};

const RECOMMENDATIONS_THEME = {
  gradient: ["#FDFCFB", "#F9FAF8", "#FAF9F6"] as const,
  borderColor: "rgba(216, 233, 222, 0.5)",
  orb: "rgba(149, 213, 178, 0.09)",
  iconBg: "rgba(149, 213, 178, 0.12)",
  headerGradient: ["#FAFAF8", "#F4F2EE"] as const,
  headerBorder: "rgba(216, 233, 222, 0.4)",
  headerIcon: "#8FB5A0",
  countBadgeBg: "#F0F5F2",
  countBadgeBorder: "rgba(183, 228, 199, 0.35)",
  countBadgeText: "#7A9E8E",
  sectionPriority: {
    accent: "#B8A48E",
    iconBg: "rgba(196, 168, 130, 0.12)",
    countBg: "rgba(196, 168, 130, 0.1)",
  },
  sectionTreatment: {
    accent: "#7A9E8E",
    iconBg: "rgba(107, 155, 136, 0.12)",
    countBg: "rgba(107, 155, 136, 0.1)",
  },
  clinical: {
    gradient: ["#FAF8FE", "#F3EFF9"] as const,
    border: "rgba(220, 210, 235, 0.4)",
    icon: "#9B8BB8",
    label: "#8A7DA8",
    text: "#6E667F",
    iconBg: "rgba(155, 139, 184, 0.1)",
  },
  empty: {
    gradient: ["#FAFDFB", "#F2F8F4"] as const,
    border: "rgba(183, 228, 199, 0.3)",
    iconBg: "rgba(107, 155, 136, 0.1)",
    icon: "#8FB5A0",
  },
};

const REC_CARD_THEMES = [
  {
    gradient: ["#FAFDFB", "#F2F8F4"] as const,
    accent: "#7A9E8E",
    border: "rgba(183, 228, 199, 0.32)",
    iconBg: "rgba(107, 155, 136, 0.1)",
    indexBg: "rgba(107, 155, 136, 0.1)",
    icon: "leaf-outline" as const,
  },
  {
    gradient: ["#FDFBF8", "#F7F2EA"] as const,
    accent: "#B8A48E",
    border: "rgba(228, 213, 195, 0.42)",
    iconBg: "rgba(196, 168, 130, 0.1)",
    indexBg: "rgba(196, 168, 130, 0.1)",
    icon: "water-outline" as const,
  },
  {
    gradient: ["#FAFCFE", "#EFF6FA"] as const,
    accent: "#8BB4C8",
    border: "rgba(186, 215, 230, 0.38)",
    iconBg: "rgba(139, 180, 200, 0.1)",
    indexBg: "rgba(139, 180, 200, 0.1)",
    icon: "shield-checkmark-outline" as const,
  },
  {
    gradient: ["#FCFAFE", "#F5F0FA"] as const,
    accent: "#A99BC4",
    border: "rgba(220, 210, 235, 0.4)",
    iconBg: "rgba(169, 155, 196, 0.1)",
    indexBg: "rgba(169, 155, 196, 0.1)",
    icon: "sparkles-outline" as const,
  },
] as const;

const SOFT_SEVERITY_TREATMENT: Record<
  ScanSeverity,
  { dot: string; badgeBg: string; badgeBorder: string; badgeText: string; summaryBg: string; summaryBorder: string }
> = {
  none: {
    dot: "#A8BDB2",
    badgeBg: "#F4F8F6",
    badgeBorder: "rgba(183, 228, 199, 0.35)",
    badgeText: "#7A9E8E",
    summaryBg: "#F7FAF8",
    summaryBorder: "rgba(183, 228, 199, 0.3)",
  },
  mild: {
    dot: "#C4B09A",
    badgeBg: "#FBF8F4",
    badgeBorder: "rgba(228, 213, 195, 0.4)",
    badgeText: "#A8947E",
    summaryBg: "#FFFCF9",
    summaryBorder: "rgba(228, 213, 195, 0.35)",
  },
  moderate: {
    dot: "#D4B896",
    badgeBg: "#FFFAF6",
    badgeBorder: "rgba(228, 200, 170, 0.38)",
    badgeText: "#B8956E",
    summaryBg: "#FFFAF7",
    summaryBorder: "rgba(228, 200, 170, 0.32)",
  },
  severe: {
    dot: "#D4A8A8",
    badgeBg: "#FFF9F9",
    badgeBorder: "rgba(228, 190, 190, 0.38)",
    badgeText: "#B88888",
    summaryBg: "#FFF8F8",
    summaryBorder: "rgba(228, 190, 190, 0.32)",
  },
};

export default function ScanResultScreen() {
  const insets = useSafeAreaInsets();
  const topPadding = useHeaderTopPadding();
  const params = useLocalSearchParams<{
    photoUri?: string;
    result?: string;
    treeId?: string;
    plotId?: string;
    treeTag?: string;
    retake?: string;
    source?: AnalysisSource | AnalysisSource[];
  }>();

  const analysisSource = useMemo<AnalysisSource>(() => {
    const raw = params.source;
    const value = Array.isArray(raw) ? raw[0] : raw;
    return value === "upload" ? "upload" : "camera";
  }, [params.source]);

  const photoPreview = PHOTO_PREVIEW[analysisSource];

  const result = useMemo<TreeScanResult | null>(() => {
    if (!params.result) return null;
    try {
      return JSON.parse(params.result) as TreeScanResult;
    } catch {
      return null;
    }
  }, [params.result]);

  const inoculation = useMemo(
    () => (result ? buildScanInoculationAssessment(result) : null),
    [result],
  );

  const scanPhotoUri = useMemo(
    () => (result ? resolveScanPhotoUri(params.photoUri) : undefined),
    [result, params.photoUri],
  );
  const [scanImageFailed, setScanImageFailed] = useState(false);
  const [fullScreenPhoto, setFullScreenPhoto] = useState<ImageSourcePropType | null>(null);
  const [comparison, setComparison] = useState<ReturnType<typeof buildScanComparison>>(null);
  const [resultTab, setResultTab] = useState<"result" | "recommendations">("result");

  useEffect(() => {
    if (!result) return;
    void (async () => {
      const entries = await loadScanHistory();
      const treeId = typeof params.treeId === "string" ? params.treeId : undefined;
      const treeTag = typeof params.treeTag === "string" ? params.treeTag : undefined;
      const treeEntries = entries
        .filter((e) => {
          if (treeId && e.treeId === treeId) return true;
          if (treeTag && e.treeTag?.toLowerCase() === treeTag.toLowerCase()) return true;
          return !treeId && !treeTag;
        })
        .sort((a, b) => new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime());

      const latest = treeEntries[0];
      const referenceMs =
        latest?.resultJson === params.result
          ? new Date(latest.scannedAt).getTime() - 1
          : Date.now();

      const previous = findPreviousScan(entries, {
        id: latest?.id ?? "current",
        scannedAt: new Date(referenceMs).toISOString(),
        treeId,
        treeTag,
        resultJson: params.result ?? "",
        speciesName: result.species.common,
        healthStatus: result.health.status,
        healthScore: result.health.score,
        diseaseCount: result.diseases.length,
      });

      if (previous) {
        setComparison(buildScanComparison(result, previous));
      } else {
        setComparison(null);
      }
    })();
  }, [result, params.treeId, params.treeTag, params.result]);

  if (!result) {
    return (
      <View style={[styles.root, styles.center, { paddingTop: topPadding }]}>
        <View style={styles.emptyIconWrap}>
          <Ionicons name="medkit-outline" size={40} color={colors.sage} />
        </View>
        <Text style={styles.emptyTitle}>No results yet</Text>
        <Text style={styles.emptyText}>
          Analyze a tree with Dr. Juan to see species, measurements, and health
          here.
        </Text>
        <Pressable
          style={({ pressed }) => [styles.emptyBtn, pressed && styles.pressed]}
          onPress={() => router.replace("/(app)/tree-check")}
        >
          <Ionicons name="medkit-outline" size={16} color={colors.surface} />
          <Text style={styles.emptyBtnText}>Open Dr. Juan</Text>
        </Pressable>
      </View>
    );
  }

  const { species, dimensions, health, diseases, leafSignature, recommendations, treePart, clinicalNote } =
    result;
  const showRetake =
    params.retake === "1" ||
    isLowConfidenceSpecies(result) ||
    Boolean(species.uncertain);
  const healthCfg = HEALTH_CONFIG[health.status];
  const referenceImageSource = getSpeciesReferenceImage(
    species.scientific,
    species.common
  );
  const nativeSpecies = findNativeSpecies(species.scientific, species.common);

  function openNativeSpeciesPage() {
    if (nativeSpecies) {
      router.push({
        pathname: "/(app)/native-images/[species]",
        params: { species: nativeSpecies.id },
      });
      return;
    }

    router.push("/(app)/native-images");
  }

  function openScanPhotoFullScreen() {
    if (!scanPhotoUri || scanImageFailed) return;
    setFullScreenPhoto({ uri: scanPhotoUri });
  }

  async function handleShare() {
    const diseaseLines =
      diseases.length > 0
        ? diseases.map((d) => `- ${d.name} (${d.severity})`).join("\n")
        : "- No conditions detected";
    await Share.share({
      message: [
        `JuanTreePH — Dr. Juan Analysis`,
        `${species.common} (${species.scientific})`,
        `Health: ${health.score}/100 — ${healthCfg.label}`,
        health.summary,
        `Measurements: ${dimensions.heightM}m H · ${dimensions.dbhCm}cm DBH · ${dimensions.canopyWidthM}m canopy`,
        `Conditions:\n${diseaseLines}`,
      ].join("\n\n"),
    });
  }

  function scanStatusToTreeStatus(): TreeStatus {
    if (health.status === "at_risk") return "AT_RISK";
    if (health.status === "monitoring") return "MONITORING";
    return "HEALTHY";
  }

  function handleSaveToTree() {
    router.push({
      pathname: "/(app)/measure-tree",
      params: {
        treeId: typeof params.treeId === "string" ? params.treeId : undefined,
        plotId: typeof params.plotId === "string" ? params.plotId : undefined,
        heightM: String(dimensions.heightM),
        diameterCm: String(dimensions.dbhCm),
        canopySizeM: String(dimensions.canopyWidthM),
        healthScore: String(Math.max(1, Math.min(5, Math.round(health.score / 20)))),
        status: scanStatusToTreeStatus(),
      },
    });
  }

  return (
    <View style={[styles.root, { paddingTop: topPadding }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.page,
          { paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => router.replace("/(app)/plant-doctor")}
            style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Done"
          >
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Dr. Juan Result</Text>
          <Pressable
            style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
            onPress={handleShare}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Share result"
          >
            <Ionicons name="share-outline" size={20} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.content}>
        {/* Hero */}
        <LinearGradient
          colors={[...SPECIES_THEME.gradient]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { borderColor: SPECIES_THEME.borderColor }]}
        >
          <Pressable
            style={({ pressed }) => [styles.heroPhoto, pressed && styles.imagePressed]}
            onPress={openNativeSpeciesPage}
            accessibilityRole="button"
            accessibilityLabel={`Open ${species.common} in Native Images`}
            accessibilityHint="Browse reference photos for this species"
          >
            <Image
              source={referenceImageSource}
              style={styles.heroImage}
              resizeMode="cover"
            />
            <LinearGradient
              colors={["transparent", "rgba(45, 106, 79, 0.38)"]}
              style={styles.heroPhotoGradient}
            />
            <View style={styles.referenceBadge}>
              <Ionicons name="book-outline" size={11} color={colors.primaryDark} />
              <Text style={styles.referenceBadgeText}>Species reference</Text>
              <Ionicons name="chevron-forward" size={11} color={colors.primaryDark} />
            </View>
            <View style={styles.heroPhotoHint}>
              <Ionicons name="images-outline" size={13} color="#FFFFFF" />
              <Text style={styles.heroPhotoHintText}>Native Images</Text>
            </View>
            {species.isFragranceSpecies ? (
              <LinearGradient
                colors={[...SPECIES_THEME.fragranceGradient]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.fragranceBadge, { borderColor: SPECIES_THEME.fragranceBorder }]}
              >
                <Ionicons name="sparkles" size={11} color="#B45309" />
                <Text style={styles.fragranceText}>Fragrance Species</Text>
              </LinearGradient>
            ) : null}
          </Pressable>
          {scanPhotoUri && !scanImageFailed ? (
            <LinearGradient
              colors={[...SPECIES_THEME.scanGradient]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.scanPreview, { borderTopColor: SPECIES_THEME.scanBorder }]}
            >
              <View style={styles.scanPreviewHeader}>
                <View style={styles.scanPreviewIconWrap}>
                  <Ionicons name={photoPreview.icon} size={13} color={colors.primary} />
                </View>
                <Text style={styles.scanPreviewLabel}>{photoPreview.label}</Text>
              </View>
              <Pressable
                style={({ pressed }) => [
                  styles.scanPreviewImageWrap,
                  pressed && styles.imagePressed,
                ]}
                onPress={openScanPhotoFullScreen}
                accessibilityRole="button"
                accessibilityLabel="View your photo full screen"
              >
                <Image
                  source={{ uri: scanPhotoUri }}
                  style={styles.scanPreviewImage}
                  resizeMode="cover"
                  onError={() => setScanImageFailed(true)}
                />
                <View style={styles.scanPreviewExpand}>
                  <Ionicons name="expand-outline" size={16} color="#FFFFFF" />
                </View>
              </Pressable>
            </LinearGradient>
          ) : null}
          <View style={styles.heroInfoPanel}>
            <View style={styles.heroDecor} pointerEvents="none">
              <View style={[styles.heroOrb, { backgroundColor: SPECIES_THEME.orb }]} />
        </View>

        {showRetake ? (
          <Pressable
            style={({ pressed }) => [styles.retakeBanner, pressed && styles.pressed]}
            onPress={() =>
              openTreeScan({
                treeId: typeof params.treeId === "string" ? params.treeId : undefined,
                treeTag: typeof params.treeTag === "string" ? params.treeTag : undefined,
              })
            }
            accessibilityRole="button"
            accessibilityLabel="Retake photos for better species identification"
          >
            <Ionicons name="camera-outline" size={18} color="#92400E" />
            <View style={styles.retakeBannerText}>
              <Text style={styles.retakeBannerTitle}>Low species confidence</Text>
              <Text style={styles.retakeBannerSub}>
                Retake with a leaf close-up and bark photo for better Aquilaria ID.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#92400E" />
          </Pressable>
        ) : null}

        <LinearGradient
              colors={[...SPECIES_THEME.badgeGradient]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.speciesBadge, { borderColor: SPECIES_THEME.badgeBorder }]}
            >
              <Ionicons name="leaf" size={13} color={colors.primary} />
              <Text style={styles.speciesBadgeText}>{species.scientific}</Text>
            </LinearGradient>
            <Text style={styles.heroCommon}>{species.common}</Text>
            <View style={styles.heroMetaRow}>
              <SpeciesMetaChip
                icon="git-network-outline"
                label={species.family}
                gradient={SPECIES_THEME.familyChip.gradient}
                borderColor={SPECIES_THEME.familyChip.border}
                accent={SPECIES_THEME.familyChip.accent}
              />
              <SpeciesMetaChip
                icon="analytics-outline"
                label={`${Math.round(species.confidence * 100)}% match`}
                gradient={SPECIES_THEME.matchChip.gradient}
                borderColor={SPECIES_THEME.matchChip.border}
                accent={SPECIES_THEME.matchChip.accent}
              />
            </View>
            <Text style={styles.heroNotes}>{species.notes}</Text>
          </View>
        </LinearGradient>

        <HealthScoreCard
          score={health.score}
          summary={health.summary}
          config={healthCfg}
          diseaseCount={diseases.length}
        />

        {treePart ? (
          <View style={styles.metaCard}>
            <View style={styles.metaCardHeader}>
              <Ionicons name="scan-outline" size={16} color={colors.primary} />
              <Text style={styles.metaCardTitle}>Photo focus</Text>
            </View>
            <Text style={styles.metaCardValue}>
              {treePart.label} · {Math.round(treePart.confidence * 100)}% confidence
            </Text>
            <Text style={styles.metaCardSub}>
              Analysis focused on the main {treePart.label.toLowerCase()} region in your photo.
            </Text>
          </View>
        ) : null}

        <ResultTabSwitcher
          active={resultTab}
          onChange={setResultTab}
          recommendationCount={recommendations.length}
        />

        <View style={styles.tabPanel}>
          {resultTab === "result" ? (
            <>
              <View style={styles.foliageSection}>
                <View style={styles.foliageSectionHeader}>
                  <View style={styles.foliageSectionIconWrap}>
                    <Ionicons name="color-palette-outline" size={15} color={colors.primary} />
                  </View>
                  <View style={styles.foliageSectionHeaderText}>
                    <Text style={styles.foliageSectionTitle}>Foliage signature</Text>
                    <Text style={styles.foliageSectionSub}>
                      Color and canopy cues from your photo
                    </Text>
                  </View>
                </View>
                <View style={styles.chipRow}>
                  {FOLIAGE_CHIPS.map((chip) => (
                    <FoliageChip
                      key={chip.key}
                      label={chip.label}
                      value={leafSignature[chip.key]}
                      icon={chip.icon}
                      gradient={chip.gradient}
                      accent={chip.accent}
                      borderColor={chip.borderColor}
                      track={chip.track}
                    />
                  ))}
                </View>
              </View>

              <ConditionsSection diseases={diseases} symptomsOnly />
            </>
          ) : (
            <RecommendationsSection
              recommendations={recommendations}
              diseases={diseases}
              clinicalNote={clinicalNote}
            />
          )}
        </View>

        {inoculation?.isAquilaria ? (
          <Pressable
            style={({ pressed }) => [styles.inocCard, pressed && styles.pressed]}
            onPress={() => router.push("/(app)/inoculation-ai")}
            accessibilityRole="button"
          >
            <View style={styles.inocHeader}>
              <Ionicons name="flask-outline" size={18} color="#6D28D9" />
              <Text style={styles.inocTitle}>Inoculation AI</Text>
              <View
                style={[
                  styles.inocBadge,
                  { backgroundColor: inoculation.eligible ? "#E6F7EF" : "#FEF3C7" },
                ]}
              >
                <Text
                  style={[
                    styles.inocBadgeText,
                    { color: inoculation.eligible ? colors.healthy : "#B45309" },
                  ]}
                >
                  {inoculation.eligible ? "Eligible" : "Review first"}
                </Text>
              </View>
            </View>
            <Text style={styles.inocSub}>
              Resin induction success estimate: {inoculation.resinSuccessPct}%
            </Text>
            <Text style={styles.inocRec} numberOfLines={3}>
              {inoculation.recommendation}
            </Text>
            <Text style={styles.inocLink}>Open Inoculation AI →</Text>
          </Pressable>
        ) : null}

        {comparison ? (
          <View style={styles.compareCard}>
            <View style={styles.metaCardHeader}>
              <Ionicons name="git-compare-outline" size={16} color={colors.primary} />
              <Text style={styles.metaCardTitle}>Compared to previous scan</Text>
            </View>
            <Text style={styles.metaCardSub}>
              Last scan {comparison.previousLabel}
              {" · "}
              Health{" "}
              {comparison.healthDelta >= 0 ? "+" : ""}
              {comparison.healthDelta} pts
            </Text>
            {comparison.newDiseaseNames.length > 0 ? (
              <Text style={styles.compareDelta}>
                New: {comparison.newDiseaseNames.join(", ")}
              </Text>
            ) : null}
            {comparison.clearedDiseaseNames.length > 0 ? (
              <Text style={styles.compareDeltaCleared}>
                Cleared: {comparison.clearedDiseaseNames.join(", ")}
              </Text>
            ) : null}
            {comparison.newDiseaseNames.length === 0 &&
            comparison.clearedDiseaseNames.length === 0 ? (
              <Text style={styles.metaCardSub}>No change in detected conditions.</Text>
            ) : null}
          </View>
        ) : null}

        {(params.treeId || params.treeTag) ? (
          <Pressable
            style={({ pressed }) => [styles.metaCard, pressed && styles.pressed]}
            onPress={() =>
              router.push({
                pathname: "/(app)/scan-history",
                params: {
                  treeId: typeof params.treeId === "string" ? params.treeId : undefined,
                  treeTag: typeof params.treeTag === "string" ? params.treeTag : undefined,
                },
              })
            }
          >
            <View style={styles.metaCardHeader}>
              <Ionicons name="time-outline" size={16} color={colors.primary} />
              <Text style={styles.metaCardTitle}>Tree scan timeline</Text>
            </View>
            <Text style={styles.metaCardSub}>
              View previous scans for this tree to track health changes.
            </Text>
          </Pressable>
        ) : null}

        <View style={styles.disclaimer}>
          <Ionicons name="flask-outline" size={13} color={colors.textMuted} />
          <Text style={styles.disclaimerText}>
            AI estimates from a single photo support — not replace — field
            measurement and agronomist judgment.
          </Text>
        </View>
        </View>

        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [styles.scanAgainBtn, pressed && styles.pressed]}
            onPress={() => router.replace("/(app)/tree-check")}
            accessibilityRole="button"
            accessibilityLabel="Check another tree"
          >
            <Ionicons name="medkit-outline" size={18} color={colors.primary} />
            <Text style={styles.scanAgainText}>Check another tree</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
            onPress={handleSaveToTree}
            accessibilityRole="button"
          >
            <Ionicons name="save-outline" size={18} color={colors.surface} />
            <Text style={styles.saveBtnText}>Save to tree</Text>
          </Pressable>
        </View>
      </ScrollView>

      <FullScreenImageModal
        visible={fullScreenPhoto != null}
        source={fullScreenPhoto ?? { uri: "" }}
        label="Your photo"
        onClose={() => setFullScreenPhoto(null)}
      />
    </View>
  );
}

function ResultTabSwitcher({
  active,
  onChange,
  recommendationCount,
}: {
  active: "result" | "recommendations";
  onChange: (tab: "result" | "recommendations") => void;
  recommendationCount: number;
}) {
  return (
    <View style={styles.tabSwitcher}>
      <Pressable
        style={({ pressed }) => [
          styles.tabBtn,
          active === "result" && styles.tabBtnActive,
          pressed && styles.pressed,
        ]}
        onPress={() => onChange("result")}
        accessibilityRole="tab"
        accessibilityState={{ selected: active === "result" }}
      >
        <Ionicons
          name="analytics-outline"
          size={16}
          color={active === "result" ? colors.primary : colors.textMuted}
        />
        <Text style={[styles.tabBtnText, active === "result" && styles.tabBtnTextActive]}>
          Result
        </Text>
      </Pressable>
      <Pressable
        style={({ pressed }) => [
          styles.tabBtn,
          active === "recommendations" && styles.tabBtnActive,
          pressed && styles.pressed,
        ]}
        onPress={() => onChange("recommendations")}
        accessibilityRole="tab"
        accessibilityState={{ selected: active === "recommendations" }}
      >
        <Ionicons
          name="bulb-outline"
          size={16}
          color={active === "recommendations" ? colors.primary : colors.textMuted}
        />
        <Text
          style={[
            styles.tabBtnText,
            active === "recommendations" && styles.tabBtnTextActive,
          ]}
        >
          Recommendations
        </Text>
        {recommendationCount > 0 ? (
          <View style={styles.tabBadge}>
            <Text style={styles.tabBadgeText}>{recommendationCount}</Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

function RecommendationsSection({
  recommendations,
  diseases,
  clinicalNote,
}: {
  recommendations: string[];
  diseases: ScanDisease[];
  clinicalNote?: string;
}) {
  const treatmentDiseases = diseases.filter((disease) => {
    const treatmentSteps = disease.treatmentSteps?.filter(Boolean) ?? [];
    return Boolean(disease.recommendation?.trim()) || treatmentSteps.length > 0;
  });
  const hasContent =
    recommendations.length > 0 || Boolean(clinicalNote?.trim()) || treatmentDiseases.length > 0;

  return (
    <LinearGradient
      colors={[...RECOMMENDATIONS_THEME.gradient]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.recommendationsSection,
        { borderColor: RECOMMENDATIONS_THEME.borderColor },
      ]}
    >
      <View style={styles.recommendationsDecor} pointerEvents="none">
        <View
          style={[
            styles.recommendationsOrb,
            { backgroundColor: RECOMMENDATIONS_THEME.orb },
          ]}
        />
      </View>

      <LinearGradient
        colors={[...RECOMMENDATIONS_THEME.headerGradient]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.recommendationsHeader,
          { borderColor: RECOMMENDATIONS_THEME.headerBorder },
        ]}
      >
        <View
          style={[
            styles.recommendationsIconWrap,
            { backgroundColor: RECOMMENDATIONS_THEME.iconBg },
          ]}
        >
          <Ionicons name="bulb-outline" size={16} color={RECOMMENDATIONS_THEME.headerIcon} />
        </View>
        <View style={styles.recommendationsHeaderText}>
          <Text style={styles.recommendationsTitle}>Care recommendations</Text>
          <Text style={styles.recommendationsSub}>
            Prioritized next steps from Dr. Juan
          </Text>
        </View>
        {hasContent ? (
          <View
            style={[
              styles.recommendationsCountBadge,
              {
                backgroundColor: RECOMMENDATIONS_THEME.countBadgeBg,
                borderColor: RECOMMENDATIONS_THEME.countBadgeBorder,
              },
            ]}
          >
            <Text
              style={[
                styles.recommendationsCountText,
                { color: RECOMMENDATIONS_THEME.countBadgeText },
              ]}
            >
              {recommendations.length + treatmentDiseases.length}
            </Text>
          </View>
        ) : null}
      </LinearGradient>

      {!hasContent ? (
        <LinearGradient
          colors={[...RECOMMENDATIONS_THEME.empty.gradient]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.recommendationsEmpty,
            { borderColor: RECOMMENDATIONS_THEME.empty.border },
          ]}
        >
          <View
            style={[
              styles.recommendationsEmptyIcon,
              { backgroundColor: RECOMMENDATIONS_THEME.empty.iconBg },
            ]}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={22}
              color={RECOMMENDATIONS_THEME.empty.icon}
            />
          </View>
          <Text style={styles.recommendationsEmptyTitle}>All clear</Text>
          <Text style={styles.recommendationsEmptyText}>
            No specific actions needed — this tree looks healthy from your photo.
          </Text>
        </LinearGradient>
      ) : (
        <View style={styles.recommendationsBody}>
          {clinicalNote ? <ClinicalInsightCard note={clinicalNote} /> : null}

          {recommendations.length > 0 ? (
            <View style={styles.recommendationsGroup}>
              <RecSectionLabel
                icon="flag-outline"
                title="Priority actions"
                count={recommendations.length}
                accent={RECOMMENDATIONS_THEME.sectionPriority.accent}
                iconBg={RECOMMENDATIONS_THEME.sectionPriority.iconBg}
                countBg={RECOMMENDATIONS_THEME.sectionPriority.countBg}
              />
              <View style={styles.recommendationsListCard}>
                {recommendations.map((rec, index) => (
                  <RecommendationCard
                    key={rec}
                    index={index}
                    text={rec}
                    theme={REC_CARD_THEMES[index % REC_CARD_THEMES.length]}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {treatmentDiseases.length > 0 ? (
            <View style={styles.recommendationsGroup}>
              <RecSectionLabel
                icon="medkit-outline"
                title="Treatment plans"
                count={treatmentDiseases.length}
                accent={RECOMMENDATIONS_THEME.sectionTreatment.accent}
                iconBg={RECOMMENDATIONS_THEME.sectionTreatment.iconBg}
                countBg={RECOMMENDATIONS_THEME.sectionTreatment.countBg}
              />
              <View style={styles.recommendationsTreatments}>
                {treatmentDiseases.map((disease, index) => (
                  <TreatmentPlanCard
                    key={disease.key}
                    disease={disease}
                    isLast={index === treatmentDiseases.length - 1}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      )}
    </LinearGradient>
  );
}

function RecSectionLabel({
  icon,
  title,
  count,
  accent,
  iconBg,
  countBg,
}: {
  icon: IoniconName;
  title: string;
  count: number;
  accent: string;
  iconBg: string;
  countBg: string;
}) {
  return (
    <View style={styles.recSectionLabel}>
      <View style={[styles.recSectionIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={13} color={accent} />
      </View>
      <Text style={styles.recSectionTitle}>{title}</Text>
      <View style={[styles.recSectionCount, { backgroundColor: countBg }]}>
        <Text style={[styles.recSectionCountText, { color: accent }]}>{count}</Text>
      </View>
    </View>
  );
}

function ClinicalInsightCard({ note }: { note: string }) {
  const theme = RECOMMENDATIONS_THEME.clinical;
  return (
    <LinearGradient
      colors={[...theme.gradient]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.clinicalInsightCard, { borderColor: theme.border }]}
    >
      <View style={styles.clinicalInsightHeader}>
        <View style={[styles.clinicalInsightIcon, { backgroundColor: theme.iconBg }]}>
          <Ionicons name="medical-outline" size={14} color={theme.icon} />
        </View>
        <Text style={[styles.clinicalInsightLabel, { color: theme.label }]}>
          Clinical insight
        </Text>
      </View>
      <Text style={[styles.clinicalInsightText, { color: theme.text }]}>{note}</Text>
    </LinearGradient>
  );
}

function RecommendationCard({
  index,
  text,
  theme,
}: {
  index: number;
  text: string;
  theme: (typeof REC_CARD_THEMES)[number];
}) {
  return (
    <LinearGradient
      colors={[...theme.gradient]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.recommendationCard, { borderColor: theme.border }]}
    >
      <View style={[styles.recommendationIndex, { backgroundColor: theme.indexBg }]}>
        <Text style={[styles.recommendationIndexText, { color: theme.accent }]}>
          {index + 1}
        </Text>
      </View>
      <View style={styles.recommendationCardBody}>
        <View style={styles.recommendationCardTop}>
          <View style={[styles.recommendationIconWrap, { backgroundColor: theme.iconBg }]}>
            <Ionicons name={theme.icon} size={14} color={theme.accent} />
          </View>
          <View
            style={[
              styles.recommendationAccentBar,
              { backgroundColor: theme.accent, opacity: 0.22 },
            ]}
          />
        </View>
        <Text style={styles.recommendationCardText}>{text}</Text>
      </View>
    </LinearGradient>
  );
}

function TreatmentPlanCard({
  disease,
  isLast,
}: {
  disease: ScanDisease;
  isLast: boolean;
}) {
  const sevCfg = SEVERITY_CONFIG[disease.severity];
  const softCfg = SOFT_SEVERITY_TREATMENT[disease.severity];
  const treatmentSteps = disease.treatmentSteps?.filter(Boolean) ?? [];

  return (
    <View style={[styles.treatmentPlanCard, !isLast && styles.treatmentPlanDivider]}>
      <View style={styles.treatmentPlanHeader}>
        <View style={[styles.treatmentPlanDot, { backgroundColor: softCfg.dot }]} />
        <View style={styles.treatmentPlanHeaderText}>
          <Text style={styles.treatmentPlanName}>{disease.name}</Text>
          <Text style={styles.treatmentPlanMeta}>{disease.category}</Text>
        </View>
        <View
          style={[
            styles.treatmentPlanSeverity,
            { backgroundColor: softCfg.badgeBg, borderColor: softCfg.badgeBorder },
          ]}
        >
          <Text style={[styles.treatmentPlanSeverityText, { color: softCfg.badgeText }]}>
            {sevCfg.label}
          </Text>
        </View>
      </View>

      {disease.recommendation ? (
        <View
          style={[
            styles.treatmentPlanSummary,
            {
              backgroundColor: softCfg.summaryBg,
              borderColor: softCfg.summaryBorder,
            },
          ]}
        >
          <Text style={styles.treatmentPlanSummaryText}>{disease.recommendation}</Text>
        </View>
      ) : null}

      {treatmentSteps.length > 0 ? (
        <View style={styles.treatmentPlanSteps}>
          {treatmentSteps.map((step, index) => (
            <TreatmentStepRow
              key={`${index}-${step.slice(0, 24)}`}
              index={index}
              text={step}
              accent={softCfg.badgeText}
            />
          ))}
        </View>
      ) : null}

      {disease.clinicalNote ? (
        <Text style={styles.treatmentPlanClinical}>{disease.clinicalNote}</Text>
      ) : null}
    </View>
  );
}

function splitHealthSummary(summary: string): { lead: string; details: string[] } {
  const leadMatch = summary.match(/^(.*? detected(?: —|:)?)\s*/i);
  const lead = leadMatch?.[1]?.trim() ?? "";
  const rest = leadMatch ? summary.slice(leadMatch[0].length) : summary;
  const details = rest
    .split(/;\s+/)
    .map((part) => part.replace(/\.\s*Monitor.*$/i, ".").trim())
    .filter(Boolean);
  return { lead, details };
}

function HealthScoreCard({
  score,
  summary,
  config,
  diseaseCount = 0,
}: {
  score: number;
  summary: string;
  config: (typeof HEALTH_CONFIG)[ScanHealthStatus];
  diseaseCount?: number;
}) {
  const { lead, details } = splitHealthSummary(summary);
  const showBullets = diseaseCount > 0 && details.length >= 1;

  return (
    <LinearGradient
      colors={[...config.gradient]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.healthCard, { borderColor: config.borderColor }]}
    >
      <View style={styles.healthDecor} pointerEvents="none">
        <View style={[styles.healthOrb, { backgroundColor: config.orb }]} />
      </View>

      <View style={styles.healthTopRow}>
        <View style={[styles.healthIconWrap, { backgroundColor: config.iconBg }]}>
          <Ionicons name={config.icon} size={18} color={config.color} />
        </View>
        <View style={styles.healthTopText}>
          <Text style={styles.healthEyebrow}>Tree health</Text>
          <View
            style={[
              styles.healthBadge,
              { backgroundColor: config.badgeBg, borderColor: config.borderColor },
            ]}
          >
            <View style={[styles.healthBadgeDot, { backgroundColor: config.accent }]} />
            <Text style={[styles.healthBadgeText, { color: config.color }]}>
              {config.label}
            </Text>
          </View>
        </View>
        <View style={styles.healthScoreWrap}>
          <Text style={[styles.healthScoreNum, { color: config.color }]}>{score}</Text>
          <Text style={styles.healthScoreUnit}>/100</Text>
        </View>
      </View>

      <View style={[styles.healthTrack, { backgroundColor: `${config.accent}22` }]}>
        <View
          style={[
            styles.healthFill,
            { width: `${Math.max(0, Math.min(100, score))}%`, backgroundColor: config.accent },
          ]}
        />
      </View>

      {showBullets ? (
        <View style={styles.healthSummaryBlock}>
          {lead ? <Text style={styles.healthSummaryLead}>{lead}</Text> : null}
          <View style={styles.healthSummaryList}>
            {details.map((line) => (
              <View key={line} style={styles.healthSummaryRow}>
                <View style={[styles.healthSummaryDot, { backgroundColor: config.accent }]} />
                <Text style={styles.healthSummaryItem}>{line.replace(/\.\s*$/, "")}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <Text style={styles.healthSummary}>{summary}</Text>
      )}
    </LinearGradient>
  );
}

function SpeciesMetaChip({
  icon,
  label,
  gradient,
  borderColor,
  accent,
}: {
  icon: IoniconName;
  label: string;
  gradient: readonly [string, string];
  borderColor: string;
  accent: string;
}) {
  return (
    <LinearGradient
      colors={[...gradient]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.heroMetaChip, { borderColor }]}
    >
      <View style={[styles.heroMetaIconWrap, { backgroundColor: `${accent}16` }]}>
        <Ionicons name={icon} size={11} color={accent} />
      </View>
      <Text style={[styles.heroMetaText, { color: accent }]}>{label}</Text>
    </LinearGradient>
  );
}

function FoliageChip({
  label,
  value,
  icon,
  gradient,
  accent,
  borderColor,
  track,
}: {
  label: string;
  value: number;
  icon: IoniconName;
  gradient: readonly [string, string];
  accent: string;
  borderColor: string;
  track: string;
}) {
  const pct = Math.round(value * 100);

  return (
    <LinearGradient
      colors={[...gradient]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.foliageChip, { borderColor }]}
    >
      <View style={styles.foliageChipTop}>
        <View style={[styles.foliageIconWrap, { backgroundColor: `${accent}18` }]}>
          <Ionicons name={icon} size={14} color={accent} />
        </View>
        <Text style={[styles.foliagePct, { color: accent }]}>{pct}%</Text>
      </View>
      <Text style={[styles.foliageLabel, { color: accent }]}>{label}</Text>
      <View style={[styles.foliageTrack, { backgroundColor: track }]}>
        <View
          style={[
            styles.foliageFill,
            { width: `${pct}%`, backgroundColor: accent },
          ]}
        />
      </View>
    </LinearGradient>
  );
}

function ConditionsSection({
  diseases,
  symptomsOnly = false,
}: {
  diseases: ScanDisease[];
  symptomsOnly?: boolean;
}) {
  return (
    <LinearGradient
      colors={[...CONDITIONS_THEME.gradient]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.conditionsSection, { borderColor: CONDITIONS_THEME.borderColor }]}
    >
      <View style={styles.conditionsDecor} pointerEvents="none">
        <View style={[styles.conditionsOrb, { backgroundColor: CONDITIONS_THEME.orb }]} />
      </View>

      <View style={styles.conditionsHeader}>
        <View
          style={[
            styles.conditionsIconWrap,
            { backgroundColor: CONDITIONS_THEME.iconBg },
          ]}
        >
          <Ionicons name="leaf-outline" size={15} color={colors.primary} />
        </View>
        <View style={styles.conditionsHeaderText}>
          <Text style={styles.conditionsTitle}>Symptoms detected</Text>
          <Text style={styles.conditionsSub}>
            {diseases.length > 0
              ? `${diseases.length} condition${diseases.length === 1 ? "" : "s"} from your photo`
              : "Signs spotted in your tree photo"}
          </Text>
        </View>
        {diseases.length > 0 ? (
          <View style={styles.conditionsCount}>
            <Text style={styles.conditionsCountText}>{diseases.length}</Text>
          </View>
        ) : null}
      </View>

      {diseases.length === 0 ? (
        <View style={styles.conditionsEmpty}>
          <View style={styles.conditionsEmptyIcon}>
            <Ionicons name="checkmark-circle-outline" size={18} color={colors.healthy} />
          </View>
          <Text style={styles.conditionsEmptyText}>No issues flagged in this photo</Text>
        </View>
      ) : (
        <View style={styles.conditionsList}>
          {diseases.map((disease, index) => (
            <ConditionRow
              key={disease.key}
              disease={disease}
              isLast={index === diseases.length - 1}
              symptomsOnly={symptomsOnly}
            />
          ))}
        </View>
      )}
    </LinearGradient>
  );
}

function ConditionSectionLabel({
  icon,
  label,
  accent,
}: {
  icon: IoniconName;
  label: string;
  accent: string;
}) {
  return (
    <View style={styles.conditionSectionLabel}>
      <Ionicons name={icon} size={12} color={accent} />
      <Text style={[styles.conditionSectionLabelText, { color: accent }]}>{label}</Text>
    </View>
  );
}

function SymptomBullet({
  text,
  accent,
}: {
  text: string;
  accent: string;
}) {
  return (
    <View style={styles.symptomBulletRow}>
      <View style={[styles.symptomBulletDot, { backgroundColor: accent }]} />
      <Text style={styles.symptomBulletText}>{text}</Text>
    </View>
  );
}

function TreatmentStepRow({
  index,
  text,
  accent,
}: {
  index: number;
  text: string;
  accent: string;
}) {
  return (
    <View style={styles.treatmentStepRow}>
      <View style={[styles.treatmentStepBadge, { backgroundColor: `${accent}18`, borderColor: `${accent}40` }]}>
        <Text style={[styles.treatmentStepBadgeText, { color: accent }]}>{index + 1}</Text>
      </View>
      <Text style={styles.treatmentStepText}>{text}</Text>
    </View>
  );
}

function ConditionRow({
  disease,
  isLast,
  symptomsOnly = false,
  treatmentOnly = false,
}: {
  disease: ScanDisease;
  isLast: boolean;
  symptomsOnly?: boolean;
  treatmentOnly?: boolean;
}) {
  const sevCfg = SEVERITY_CONFIG[disease.severity];
  const symptoms = disease.symptoms?.filter(Boolean) ?? [];
  const treatmentSteps = disease.treatmentSteps?.filter(Boolean) ?? [];
  const hasTreatment =
    Boolean(disease.recommendation?.trim()) || treatmentSteps.length > 0;
  const showAbout =
    !symptomsOnly && !treatmentOnly && (disease.severity === "moderate" || disease.severity === "severe");
  const showTreatment = treatmentOnly ? hasTreatment : !symptomsOnly && hasTreatment;
  const showSymptoms = !treatmentOnly && symptoms.length > 0;
  const showDetail = showSymptoms || showAbout || showTreatment;

  if (treatmentOnly && !showTreatment) {
    return null;
  }

  return (
    <View style={[styles.conditionRow, !isLast && styles.conditionDivider]}>
      <View style={styles.conditionMain}>
        <View style={[styles.conditionDot, { backgroundColor: sevCfg.color }]} />
        <View style={styles.conditionBody}>
          <Text style={styles.conditionName}>{disease.name}</Text>
          <Text style={styles.conditionMeta}>{disease.category}</Text>
        </View>
        <View
          style={[
            styles.conditionSeverity,
            { backgroundColor: sevCfg.bg, borderColor: sevCfg.border },
          ]}
        >
          <Text style={[styles.conditionSeverityText, { color: sevCfg.color }]}>
            {sevCfg.label}
          </Text>
        </View>
      </View>

      {showDetail ? (
        <View style={styles.conditionDetail}>
          {showSymptoms ? (
            <View style={styles.conditionSymptomsCard}>
              <ConditionSectionLabel
                icon="eye-outline"
                label="Observed signs"
                accent={sevCfg.color}
              />
              <View style={styles.conditionSymptoms}>
                {symptoms.map((symptom) => (
                  <SymptomBullet key={symptom} text={symptom} accent={sevCfg.color} />
                ))}
              </View>
            </View>
          ) : null}

          {showAbout ? (
            <View style={styles.conditionAboutCard}>
              <ConditionSectionLabel
                icon="information-circle-outline"
                label="What this means"
                accent={colors.textMuted}
              />
              <Text style={styles.conditionSummary}>{disease.summary}</Text>
            </View>
          ) : null}

          {showTreatment ? (
            <View
              style={[
                styles.conditionTreatment,
                {
                  backgroundColor: sevCfg.treatmentBg,
                  borderColor: sevCfg.treatmentBorder,
                },
              ]}
            >
              <ConditionSectionLabel
                icon="medkit-outline"
                label="Treatment plan"
                accent={sevCfg.color}
              />
              {disease.recommendation ? (
                <Text style={styles.conditionTreatmentText}>{disease.recommendation}</Text>
              ) : null}
              {treatmentSteps.length > 0 ? (
                <View style={styles.conditionTreatmentSteps}>
                  {treatmentSteps.map((step, index) => (
                    <TreatmentStepRow
                      key={`${index}-${step.slice(0, 24)}`}
                      index={index}
                      text={step}
                      accent={sevCfg.color}
                    />
                  ))}
                </View>
              ) : null}
              {disease.clinicalNote ? (
                <Text style={styles.conditionClinicalNote}>{disease.clinicalNote}</Text>
              ) : null}
            </View>
          ) : null}

          <Text style={styles.conditionConf}>
            {Math.round(disease.confidence * 100)}% confidence
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    minHeight: 0,
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 36,
  },
  emptyIconWrap: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "rgba(149,213,178,0.14)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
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
    lineHeight: 19,
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingHorizontal: 22,
    paddingVertical: 13,
    marginTop: 8,
    ...shadows.button,
  },
  emptyBtnText: {
    color: colors.surface,
    fontWeight: "700",
    fontSize: 14,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: layout.screenPaddingX,
    paddingVertical: 10,
    backgroundColor: colors.background,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.badge,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: 0.2,
  },

  scroll: {
    flex: 1,
    minHeight: 0,
  },
  page: {
    flexGrow: 1,
  },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 4,
    gap: layout.cardGap,
  },

  hero: {
    borderRadius: radii.card,
    overflow: "hidden",
    borderWidth: 1.5,
  },
  heroPhoto: {
    height: 148,
    position: "relative",
    backgroundColor: colors.primaryDark,
  },
  imagePressed: {
    opacity: 0.92,
  },
  heroImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  heroPlaceholder: {
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  heroPhotoGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  referenceBadge: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.4)",
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  referenceBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.primaryDark,
    letterSpacing: 0.2,
  },
  heroPhotoHint: {
    position: "absolute",
    bottom: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(27, 67, 50, 0.72)",
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  heroPhotoHintText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  scanPreview: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 8,
  },
  scanPreviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  scanPreviewIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.38)",
    alignItems: "center",
    justifyContent: "center",
  },
  scanPreviewLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: colors.textMuted,
    textTransform: "uppercase",
  },
  scanPreviewImageWrap: {
    position: "relative",
    borderRadius: radii.input,
    overflow: "hidden",
  },
  scanPreviewImage: {
    width: "100%",
    height: 120,
    borderRadius: radii.input,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.35)",
  },
  scanPreviewExpand: {
    position: "absolute",
    right: 10,
    bottom: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(27, 67, 50, 0.72)",
    alignItems: "center",
    justifyContent: "center",
  },
  fragranceBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
  },
  fragranceText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#B45309",
  },
  heroInfoPanel: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 8,
    overflow: "hidden",
    position: "relative",
  },
  heroDecor: {
    ...StyleSheet.absoluteFillObject,
  },
  heroOrb: {
    position: "absolute",
    width: 110,
    height: 110,
    borderRadius: 55,
    top: -32,
    right: -18,
  },
  speciesBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: "flex-start",
    borderWidth: 1,
    zIndex: 1,
  },
  speciesBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primaryDark,
    fontStyle: "italic",
  },
  heroCommon: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: -0.3,
    zIndex: 1,
  },
  heroMetaRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
    zIndex: 1,
  },
  heroMetaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  heroMetaIconWrap: {
    width: 22,
    height: 22,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  heroMetaText: {
    fontSize: 11,
    fontWeight: "700",
  },
  heroNotes: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
    zIndex: 1,
  },

  healthCard: {
    borderRadius: radii.card,
    padding: 16,
    gap: 12,
    borderWidth: 1.5,
    overflow: "hidden",
  },
  healthDecor: {
    ...StyleSheet.absoluteFillObject,
  },
  healthOrb: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    top: -36,
    right: -24,
  },
  healthTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    zIndex: 1,
  },
  healthIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  healthTopText: {
    flex: 1,
    gap: 6,
  },
  healthEyebrow: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textMuted,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  healthBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  healthBadgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  healthBadgeText: {
    fontSize: 12,
    fontWeight: "800",
  },
  healthScoreWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 2,
  },
  healthScoreNum: {
    fontSize: 34,
    fontWeight: "800",
    lineHeight: 36,
  },
  healthScoreUnit: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textMuted,
    marginBottom: 4,
  },
  healthTrack: {
    height: 8,
    borderRadius: 999,
    overflow: "hidden",
    zIndex: 1,
  },
  healthFill: {
    height: "100%",
    borderRadius: 999,
  },
  healthSummary: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 20,
    zIndex: 1,
  },
  healthSummaryBlock: {
    gap: 8,
    zIndex: 1,
  },
  healthSummaryLead: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    lineHeight: 18,
  },
  healthSummaryList: {
    gap: 6,
  },
  healthSummaryRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  healthSummaryDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 7,
  },
  healthSummaryItem: {
    flex: 1,
    fontSize: 13,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 20,
  },

  tabSwitcher: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
    backgroundColor: colors.mintSoft,
    borderRadius: radii.card,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: radii.input,
  },
  tabBtnActive: {
    backgroundColor: colors.surface,
    ...shadows.badge,
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.textMuted,
  },
  tabBtnTextActive: {
    color: colors.primary,
  },
  tabBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.surface,
  },
  tabPanel: {
    gap: 12,
    marginBottom: 12,
  },
  recommendationsSection: {
    borderRadius: radii.card,
    padding: 14,
    gap: 14,
    borderWidth: 1.5,
    overflow: "hidden",
    ...shadows.badge,
  },
  recommendationsDecor: {
    position: "absolute",
    top: -20,
    right: -20,
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: "hidden",
  },
  recommendationsOrb: {
    width: "100%",
    height: "100%",
    borderRadius: 60,
  },
  recommendationsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    zIndex: 1,
  },
  recommendationsIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  recommendationsHeaderText: {
    flex: 1,
    gap: 2,
  },
  recommendationsTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  recommendationsSub: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 16,
  },
  recommendationsCountBadge: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    borderWidth: 1,
  },
  recommendationsCountText: {
    fontSize: 12,
    fontWeight: "700",
  },
  recommendationsEmpty: {
    alignItems: "center",
    gap: 6,
    borderRadius: radii.input,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.45)",
    zIndex: 1,
  },
  recommendationsEmptyIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(82, 183, 136, 0.16)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  recommendationsEmptyTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#7A9E8E",
  },
  recommendationsEmptyText: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 18,
    textAlign: "center",
  },
  recommendationsBody: {
    gap: 16,
    zIndex: 1,
  },
  recommendationsGroup: {
    gap: 10,
  },
  recSectionLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  recSectionIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  recSectionTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: colors.textMuted,
    letterSpacing: 0.2,
  },
  recSectionCount: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  recSectionCountText: {
    fontSize: 11,
    fontWeight: "700",
  },
  clinicalInsightCard: {
    borderRadius: radii.input,
    padding: 14,
    gap: 8,
    borderWidth: 1,
  },
  clinicalInsightHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  clinicalInsightIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  clinicalInsightLabel: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  clinicalInsightText: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 20,
  },
  recommendationsListCard: {
    gap: 10,
  },
  recommendationCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
  },
  recommendationIndex: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  recommendationIndexText: {
    fontSize: 13,
    fontWeight: "700",
  },
  recommendationCardBody: {
    flex: 1,
    gap: 8,
  },
  recommendationCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  recommendationIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  recommendationAccentBar: {
    flex: 1,
    height: 2,
    borderRadius: 999,
  },
  recommendationCardText: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.text,
    lineHeight: 20,
  },
  recommendationsTreatments: {
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderRadius: radii.input,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(216, 233, 222, 0.45)",
  },
  treatmentPlanCard: {
    gap: 10,
  },
  treatmentPlanDivider: {
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(216, 233, 222, 0.45)",
  },
  treatmentPlanHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  treatmentPlanDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  treatmentPlanHeaderText: {
    flex: 1,
    gap: 2,
  },
  treatmentPlanName: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  treatmentPlanMeta: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
  },
  treatmentPlanSeverity: {
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
  },
  treatmentPlanSeverityText: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  treatmentPlanSummary: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
  },
  treatmentPlanSummaryText: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.text,
    lineHeight: 19,
  },
  treatmentPlanSteps: {
    gap: 8,
  },
  treatmentPlanClinical: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 17,
    fontStyle: "italic",
  },

  foliageSection: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 14,
    gap: 12,
    borderWidth: 1.5,
    borderColor: "rgba(183, 228, 199, 0.38)",
    ...shadows.badge,
  },
  foliageSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  foliageSectionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  foliageSectionHeaderText: {
    flex: 1,
    gap: 2,
  },
  foliageSectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
  },
  foliageSectionSub: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
  },

  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  foliageChip: {
    borderRadius: 16,
    padding: 12,
    minWidth: "47%",
    flexGrow: 1,
    gap: 6,
    borderWidth: 1.5,
  },
  foliageChipTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  foliageIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  foliagePct: {
    fontSize: 20,
    fontWeight: "800",
  },
  foliageLabel: {
    fontSize: 11,
    fontWeight: "700",
    opacity: 0.88,
  },
  foliageTrack: {
    height: 5,
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 2,
  },
  foliageFill: {
    height: "100%",
    borderRadius: 999,
    opacity: 0.72,
  },

  conditionsSection: {
    borderRadius: radii.card,
    padding: 14,
    gap: 12,
    borderWidth: 1.5,
    overflow: "hidden",
  },
  conditionsDecor: {
    ...StyleSheet.absoluteFillObject,
  },
  conditionsOrb: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    top: -28,
    right: -20,
  },
  conditionsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    zIndex: 1,
  },
  conditionsIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  conditionsHeaderText: {
    flex: 1,
    gap: 2,
  },
  conditionsTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
  },
  conditionsSub: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
  },
  conditionsCount: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 7,
  },
  conditionsCountText: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.primary,
  },
  conditionsEmpty: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 4,
    zIndex: 1,
  },
  conditionsEmptyIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.65)",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  conditionsEmptyText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 18,
  },
  conditionsList: {
    gap: 4,
    zIndex: 1,
  },
  conditionRow: {
    paddingVertical: 12,
    gap: 10,
  },
  conditionDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(183, 228, 199, 0.35)",
  },
  conditionMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  conditionDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  conditionBody: {
    flex: 1,
    gap: 2,
  },
  conditionName: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  conditionMeta: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
  },
  conditionSeverity: {
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  conditionSeverityText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  conditionDetail: {
    marginLeft: 17,
    gap: 10,
  },
  conditionSectionLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  conditionSectionLabelText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  conditionSymptomsCard: {
    backgroundColor: "rgba(255,255,255,0.72)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.35)",
    padding: 12,
  },
  conditionSymptoms: {
    gap: 8,
  },
  symptomBulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  symptomBulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
  },
  symptomBulletText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "500",
    color: colors.text,
    lineHeight: 20,
  },
  conditionAboutCard: {
    backgroundColor: "rgba(255,255,255,0.55)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.25)",
    padding: 12,
  },
  conditionSummary: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 18,
  },
  conditionTreatment: {
    borderRadius: 14,
    padding: 12,
    gap: 8,
    borderWidth: 1,
  },
  conditionTreatmentText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    lineHeight: 20,
  },
  conditionTreatmentSteps: {
    gap: 10,
    marginTop: 2,
  },
  treatmentStepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  treatmentStepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  treatmentStepBadgeText: {
    fontSize: 11,
    fontWeight: "800",
  },
  treatmentStepText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 18,
  },
  conditionClinicalNote: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,0,0,0.06)",
    fontSize: 10,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 15,
    fontStyle: "italic",
  },
  conditionConf: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textMuted,
    paddingLeft: 2,
    letterSpacing: 0.2,
  },

  retakeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: layout.screenPaddingX,
    marginBottom: 12,
    padding: 12,
    borderRadius: radii.input,
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  retakeBannerText: { flex: 1, gap: 2 },
  retakeBannerTitle: { fontSize: 13, fontWeight: "800", color: "#92400E" },
  retakeBannerSub: { fontSize: 12, fontWeight: "500", color: "#B45309", lineHeight: 16 },
  disclaimer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 4,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 15,
  },

  footer: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 16,
    marginTop: 4,
    backgroundColor: colors.background,
  },
  scanAgainBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.mintSoft,
    borderRadius: radii.button,
    paddingVertical: 15,
  },
  scanAgainText: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.primary,
  },
  saveBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 15,
    ...shadows.button,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.surface,
  },

  metaCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
    marginBottom: 12,
  },
  metaCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  metaCardTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
  },
  metaCardValue: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  metaCardSub: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  compareCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
    marginBottom: 12,
  },
  compareDelta: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.atRisk,
    lineHeight: 17,
  },
  compareDeltaCleared: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.healthy,
    lineHeight: 17,
  },
  inocCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 16,
    borderWidth: 1,
    borderColor: "#DDD6FE",
    marginBottom: 12,
    gap: 6,
  },
  inocHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  inocTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  inocBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  inocBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  inocSub: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  inocRec: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  inocLink: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6D28D9",
    marginTop: 4,
  },

  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
