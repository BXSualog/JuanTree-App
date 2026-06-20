import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { shadows } from "../../constants/shadows";
import { colors, layout, radii } from "../../constants/theme";
import type { TreeScanContext } from "../../lib/plantDoctorRoutes";
import {
  openTreeScan,
  openTreeUpload,
} from "../../lib/plantDoctorRoutes";
const OPTIONS = [
  {
    title: "Tree Scan",
    subtitle: "Point your camera — Dr. Juan does the rest",
    badge: "Live",
    icon: "scan-outline" as const,
    route: "/(app)/tree-scan",
    cardBg: "#F3FAF5",
    iconBg: "#FFFFFF",
    iconRing: "#DFF2E6",
    iconColor: "#40916C",
    badgeBg: "#E4F4EA",
    badgeText: "#52796F",
    accent: "#74C69D",
    arrowBg: "#EAF6EF",
    arrowColor: "#40916C",
  },
  {
    title: "Upload Image",
    subtitle: "Already got the shot? Send it over",
    badge: "Gallery",
    icon: "images-outline" as const,
    route: "/(app)/tree-upload",
    cardBg: "#FFFAF4",
    iconBg: "#FFFFFF",
    iconRing: "#F8EBD8",
    iconColor: "#B08968",
    badgeBg: "#F9EFE3",
    badgeText: "#92705A",
    accent: "#DDB892",
    arrowBg: "#F9F0E8",
    arrowColor: "#B08968",
  },
] as const;

const TIPS = [
  { icon: "sunny-outline" as const, text: "Soft daylight gives the best leaf color" },
  { icon: "leaf-outline" as const, text: "Step 1: leaf close-up · Step 2: bark/trunk for Aquilaria" },
  { icon: "sparkles-outline" as const, text: "Aquilaria-first species ID, health, and disease scouting" },
] as const;

export default function TreeCheckScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    treeId?: string;
    treeTag?: string;
    plotId?: string;
  }>();

  const treeContext: TreeScanContext = {
    treeId: typeof params.treeId === "string" ? params.treeId : undefined,
    treeTag: typeof params.treeTag === "string" ? params.treeTag : undefined,
    plotId: typeof params.plotId === "string" ? params.plotId : undefined,
  };

  const linkedLabel = treeContext.treeTag
    ? `Linked to tree ${treeContext.treeTag}`
    : null;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["#F7FCF8", colors.background, "#F4FAF6"]}
        style={StyleSheet.absoluteFill}
      />

      <View
        style={[
          styles.headerNav,
          { paddingTop: insets.top + layout.headerPaddingTop },
        ]}
      >
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={22} color={colors.surface} />
          </Pressable>
          <View style={styles.headerCenter}>
            <View style={styles.headerTitleRow}>
              <Ionicons name="medkit" size={18} color={colors.sage} />
              <Text style={styles.headerTitle}>Dr. Juan</Text>
            </View>
            <Text style={styles.headerSub}>Your field-side tree specialist</Text>
          </View>
          <View style={styles.headerBtnSpacer} />
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.body,
          { paddingBottom: insets.bottom + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.decorWrap} pointerEvents="none">
          <View style={[styles.decorBlob, styles.decorBlobTop]} />
          <View style={[styles.decorBlob, styles.decorBlobBottom]} />
        </View>

        <LinearGradient
          colors={["#EAF7EF", "#E8F0FF", "#FFF3E8"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.introCard}
        >
          <View style={styles.introDecor} pointerEvents="none">
            <View style={[styles.introOrb, styles.introOrbMint]} />
            <View style={[styles.introOrb, styles.introOrbSky]} />
            <View style={[styles.introOrb, styles.introOrbPeach]} />
          </View>

          <View style={styles.introBadgeRow}>
            <View style={styles.introBadge}>
              <Ionicons name="sparkles" size={11} color="#7C3AED" />
              <Text style={styles.introBadgeText}>AI-powered</Text>
            </View>
          </View>

          <LinearGradient
            colors={["#DDD6FE", "#C4B5FD", "#A78BFA"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.introIconWrap}
          >
            <View style={styles.introIconInner}>
              <Ionicons name="medkit" size={28} color="#6D28D9" />
            </View>
          </LinearGradient>

          <Text style={styles.introTitle}>How should Dr. Juan see the tree?</Text>
          <Text style={styles.introText}>
            Pick live camera or a photo from your gallery — same diagnosis either way.
          </Text>
          {linkedLabel ? (
            <View style={styles.linkedBadge}>
              <Ionicons name="link-outline" size={12} color={colors.primary} />
              <Text style={styles.linkedBadgeText}>{linkedLabel}</Text>
            </View>
          ) : null}

          <View style={styles.introChips}>
            <View style={[styles.introChip, styles.introChipScan]}>
              <Ionicons name="scan-outline" size={13} color="#2D6A4F" />
              <Text style={[styles.introChipText, styles.introChipScanText]}>Camera</Text>
            </View>
            <View style={[styles.introChip, styles.introChipUpload]}>
              <Ionicons name="images-outline" size={13} color="#B45309" />
              <Text style={[styles.introChipText, styles.introChipUploadText]}>Gallery</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.optionsWrap}>
          {OPTIONS.map((option) => (
            <OptionCard key={option.route} option={option} context={treeContext} />
          ))}
        </View>

        <View style={styles.tipsCard}>
          <Text style={styles.tipsTitle}>Quick tips</Text>
          {TIPS.map((tip) => (
            <View key={tip.text} style={styles.tipRow}>
              <View style={styles.tipIconWrap}>
                <Ionicons name={tip.icon} size={14} color={colors.primaryLight} />
              </View>
              <Text style={styles.tipText}>{tip.text}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function OptionCard({
  option,
  context,
}: {
  option: (typeof OPTIONS)[number];
  context: TreeScanContext;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.optionCard,
        { backgroundColor: option.cardBg, borderColor: option.iconRing },
        pressed && styles.optionCardPressed,
      ]}
      onPress={() =>
        option.route.includes("tree-scan")
          ? openTreeScan(context)
          : openTreeUpload(context)
      }
      accessibilityRole="button"
      accessibilityLabel={`${option.title}. ${option.subtitle}`}
    >
      <View style={[styles.optionIconOuter, { backgroundColor: option.iconRing }]}>
        <View style={[styles.optionIconWrap, { backgroundColor: option.iconBg }]}>
          <Ionicons name={option.icon} size={24} color={option.iconColor} />
        </View>
      </View>

      <View style={styles.optionBody}>
        <View style={styles.optionTitleRow}>
          <Text style={styles.optionTitle}>{option.title}</Text>
          <View style={[styles.optionBadge, { backgroundColor: option.badgeBg }]}>
            <Text style={[styles.optionBadgeText, { color: option.badgeText }]}>
              {option.badge}
            </Text>
          </View>
        </View>
        <Text style={styles.optionSub}>{option.subtitle}</Text>
      </View>

      <View style={[styles.optionArrow, { backgroundColor: option.arrowBg }]}>
        <Ionicons name="arrow-forward" size={16} color={option.arrowColor} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerNav: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: 14,
    borderBottomLeftRadius: radii.input,
    borderBottomRightRadius: radii.input,
    ...shadows.badge,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.surface,
    letterSpacing: 0.1,
  },
  headerSub: {
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(255,255,255,0.72)",
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  headerBtnSpacer: {
    width: 36,
    height: 36,
  },
  scroll: {
    flex: 1,
  },
  body: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 18,
    gap: 14,
  },
  decorWrap: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  decorBlob: {
    position: "absolute",
    borderRadius: 999,
    backgroundColor: "rgba(149, 213, 178, 0.12)",
  },
  decorBlobTop: {
    width: 200,
    height: 200,
    top: -60,
    right: -70,
  },
  decorBlobBottom: {
    width: 160,
    height: 160,
    bottom: 100,
    left: -60,
  },
  introCard: {
    borderRadius: radii.card,
    padding: 20,
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.55)",
    overflow: "hidden",
    ...shadows.badge,
  },
  introDecor: {
    ...StyleSheet.absoluteFillObject,
  },
  introOrb: {
    position: "absolute",
    borderRadius: 999,
  },
  introOrbMint: {
    width: 88,
    height: 88,
    top: -24,
    right: -18,
    backgroundColor: "rgba(116, 198, 157, 0.28)",
  },
  introOrbSky: {
    width: 72,
    height: 72,
    top: 48,
    left: -28,
    backgroundColor: "rgba(147, 197, 253, 0.24)",
  },
  introOrbPeach: {
    width: 64,
    height: 64,
    bottom: -18,
    right: 36,
    backgroundColor: "rgba(251, 191, 36, 0.2)",
  },
  introBadgeRow: {
    alignSelf: "stretch",
    alignItems: "flex-start",
    zIndex: 1,
  },
  introBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.82)",
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.28)",
  },
  introBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#6D28D9",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  introIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 22,
    padding: 3,
    marginTop: 2,
    zIndex: 1,
  },
  introIconInner: {
    flex: 1,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  introTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.primaryDark,
    textAlign: "center",
    lineHeight: 23,
    zIndex: 1,
  },
  introText: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 19,
    paddingHorizontal: 8,
    zIndex: 1,
  },
  introChips: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
    zIndex: 1,
  },
  introChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  introChipScan: {
    backgroundColor: "rgba(255,255,255,0.78)",
    borderColor: "rgba(116, 198, 157, 0.45)",
  },
  introChipUpload: {
    backgroundColor: "rgba(255,255,255,0.78)",
    borderColor: "rgba(251, 191, 36, 0.38)",
  },
  introChipText: {
    fontSize: 11,
    fontWeight: "700",
  },
  introChipScanText: {
    color: "#2D6A4F",
  },
  introChipUploadText: {
    color: "#B45309",
  },
  linkedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.85)",
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(116, 198, 157, 0.45)",
    zIndex: 1,
  },
  linkedBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  optionsWrap: {
    gap: 10,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 22,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    minHeight: 96,
  },
  optionCardPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.99 }],
  },
  optionIconOuter: {
    padding: 4,
    borderRadius: 18,
  },
  optionIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  optionBody: {
    flex: 1,
    gap: 4,
  },
  optionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    letterSpacing: 0.1,
  },
  optionBadge: {
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  optionBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  optionSub: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 17,
    paddingRight: 4,
  },
  optionArrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  tipsCard: {
    backgroundColor: "rgba(255,255,255,0.65)",
    borderRadius: radii.input,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: "rgba(216, 233, 222, 0.85)",
  },
  tipsTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textMuted,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  tipIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "500",
    color: colors.textMuted,
    lineHeight: 16,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
});
