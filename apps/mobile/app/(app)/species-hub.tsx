import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ComponentProps } from "react";
import { HubScreenHeader } from "../../components/HubScreenHeader";
import { shadows } from "../../constants/shadows";
import { colors, layout, radii } from "../../constants/theme";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

interface SpeciesCard {
  id: string;
  commonName: string;
  scientificName: string;
  family: string;
  icon: IoniconName;
  cardBg: string;
  accentColor: string;
  textColor: string;
  stats: { label: string; value: string }[];
  live: boolean;
  route: string;
  tagline: string;
}

const SPECIES: SpeciesCard[] = [
  {
    id: "aquilaria",
    commonName: "Agarwood",
    scientificName: "Aquilaria malaccensis",
    family: "Thymelaeaceae",
    icon: "leaf",
    cardBg: colors.primaryDark,
    accentColor: colors.sage,
    textColor: colors.surface,
    stats: [
      { label: "Trees", value: "124" },
      { label: "Inoculated", value: "68%" },
      { label: "Avg Health", value: "88%" },
    ],
    live: true,
    route: "/(app)/species-aquilaria",
    tagline:
      "Pre/post-inoculation tracking, resin development proxies, and yield forecasting.",
  },
  {
    id: "ylang",
    commonName: "Ylang-ylang",
    scientificName: "Cananga odorata",
    family: "Annonaceae",
    icon: "flower-outline",
    cardBg: "#3D2B00",
    accentColor: "#F4B942",
    textColor: colors.surface,
    stats: [
      { label: "Trees", value: "—" },
      { label: "Flowering", value: "—" },
      { label: "Oil Yield", value: "—" },
    ],
    live: false,
    route: "/(app)/species-ylang",
    tagline:
      "Flowering cycle predictor, oil-yield grades, and harvest window forecasting.",
  },
  {
    id: "vetiver",
    commonName: "Vetiver",
    scientificName: "Chrysopogon zizanioides",
    family: "Poaceae",
    icon: "git-branch-outline",
    cardBg: "#2A1F0A",
    accentColor: "#C8A96A",
    textColor: colors.surface,
    stats: [
      { label: "Plots", value: "—" },
      { label: "Root Depth", value: "—" },
      { label: "Stability", value: "—" },
    ],
    live: false,
    route: "/(app)/species-vetiver",
    tagline:
      "Root health indicators, soil stabilization index, and erosion control metrics.",
  },
];

export default function SpeciesHubScreen() {
  const insets = useSafeAreaInsets();
  const liveCount = SPECIES.filter((sp) => sp.live).length;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["#F7FCF8", colors.background, "#EFF6FF"]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.bgDecor} pointerEvents="none">
        <View style={[styles.bgOrb, styles.bgOrbTop]} />
        <View style={[styles.bgOrb, styles.bgOrbBottom]} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
      >
        <HubScreenHeader
          icon="git-network-outline"
          title="Crop Intelligence"
          subtitle="Species-specific agronomic modules for your aromatic crops"
          rightAction={
            <Pressable
              style={({ pressed }) => [styles.headerActionBtn, pressed && styles.pressed]}
              onPress={() => router.push("/(app)/species-compare")}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Compare species"
            >
              <Ionicons name="bar-chart-outline" size={20} color={colors.surface} />
            </Pressable>
          }
        />

        <View style={styles.content}>
        <LinearGradient
          colors={["#F3FAF6", "#E8F5EC", "#DFF2E6"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroBanner}
        >
          <View style={styles.heroDecor} pointerEvents="none">
            <View style={styles.heroOrb} />
          </View>
          <View style={styles.heroIconWrap}>
            <Ionicons name="sparkles" size={22} color={colors.primary} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>Fragrance-first crop modules</Text>
            <Text style={styles.heroText}>
              Species-specific agronomic intelligence across your aromatic raw
              material portfolio — from inoculation to yield forecasting.
            </Text>
          </View>
        </LinearGradient>

        <View style={styles.statsRow}>
          <StatPill
            icon="leaf-outline"
            value="3"
            label="Species"
            colors={["#F3FAF6", "#E4F3EA"]}
            accent={colors.primary}
            border="rgba(183, 228, 199, 0.52)"
          />
          <StatPill
            icon="radio-button-on-outline"
            value={String(liveCount)}
            label="Active"
            colors={["#FFFCF5", "#FEF3C7"]}
            accent="#B45309"
            border="rgba(253, 230, 138, 0.48)"
          />
          <StatPill
            icon="location-outline"
            value="PH"
            label="Terroir"
            colors={["#F4FAFF", "#E0F2FE"]}
            accent="#0284C7"
            border="rgba(186, 230, 253, 0.5)"
          />
        </View>

        <View style={styles.introChips}>
          <IntroChip icon="leaf" label="3 Species" tint="green" />
          <IntroChip icon="location-outline" label="Philippine Terroir" tint="blue" />
          <IntroChip icon="flask-outline" label="Fragrance-First" tint="amber" />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>Aromatic species modules</Text>
          <View style={styles.sectionCount}>
            <Text style={styles.sectionCountText}>{SPECIES.length}</Text>
          </View>
        </View>
        {SPECIES.map((sp) => (
          <SpeciesCard key={sp.id} species={sp} />
        ))}

        <Pressable
          style={({ pressed }) => [pressed && styles.pressed]}
          onPress={() => router.push("/(app)/species-compare")}
          accessibilityRole="button"
        >
          <LinearGradient
            colors={["#F4FAFF", "#E0F2FE"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.compareCard}
          >
            <LinearGradient
              colors={["#FFFFFF", "#EFF6FF"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.compareIconWrap}
            >
              <Ionicons name="bar-chart" size={22} color="#0284C7" />
            </LinearGradient>
            <View style={styles.compareBody}>
              <Text style={styles.compareTitle}>Multi-Species Comparison</Text>
              <Text style={styles.compareSub}>
                Side-by-side health, yield, and ROI performance across all crops
              </Text>
            </View>
            <View style={styles.compareArrow}>
              <Ionicons name="arrow-forward" size={16} color="#0284C7" />
            </View>
          </LinearGradient>
        </Pressable>

        <LinearGradient
          colors={["#FFFCF5", "#FFF7E8"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.expansionNote}
        >
          <View style={styles.expansionIconWrap}>
            <Ionicons name="time-outline" size={14} color="#B45309" />
          </View>
          <Text style={styles.expansionText}>
            Ylang-ylang and Vetiver modules activate when trees are registered
            to your portfolio. Full predictive models deploy in Year 2 alongside
            IoT sensor integration.
          </Text>
        </LinearGradient>
        </View>
      </ScrollView>
    </View>
  );
}

function StatPill({
  icon,
  value,
  label,
  colors: gradientColors,
  accent,
  border,
}: {
  icon: IoniconName;
  value: string;
  label: string;
  colors: readonly [string, string];
  accent: string;
  border: string;
}) {
  return (
    <LinearGradient
      colors={[...gradientColors]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.statPill, { borderColor: border }]}
    >
      <View style={[styles.statPillIcon, { backgroundColor: `${accent}18` }]}>
        <Ionicons name={icon} size={14} color={accent} />
      </View>
      <Text style={[styles.statValue, { color: accent }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </LinearGradient>
  );
}

function IntroChip({
  icon,
  label,
  tint,
}: {
  icon: IoniconName;
  label: string;
  tint: "green" | "blue" | "amber";
}) {
  const tintStyle =
    tint === "blue" ? styles.chipBlue : tint === "amber" ? styles.chipAmber : styles.chipGreen;
  const iconColor =
    tint === "blue" ? "#0284C7" : tint === "amber" ? "#B45309" : colors.primary;

  return (
    <View style={[styles.introChip, tintStyle]}>
      <Ionicons name={icon} size={11} color={iconColor} />
      <Text
        style={[
          styles.introChipText,
          tint === "blue" && styles.chipTextBlue,
          tint === "amber" && styles.chipTextAmber,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

function SpeciesCard({ species: sp }: { species: SpeciesCard }) {
  return (
    <Pressable
      style={({ pressed }) => [pressed && styles.pressed]}
      onPress={() =>
        router.push(sp.route as Parameters<typeof router.push>[0])
      }
      accessibilityRole="button"
      accessibilityLabel={`${sp.commonName} module`}
    >
      <LinearGradient
        colors={[sp.cardBg, `${sp.cardBg}EE`, sp.cardBg]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.speciesCard}
      >
        <View style={styles.speciesDecor} pointerEvents="none">
          <View style={[styles.speciesOrb, { backgroundColor: `${sp.accentColor}18` }]} />
        </View>

        <View style={styles.speciesTop}>
          <LinearGradient
            colors={[`${sp.accentColor}28`, `${sp.accentColor}12`]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.speciesIconWrap}
          >
            <Ionicons name={sp.icon} size={22} color={sp.accentColor} />
          </LinearGradient>
          <View style={styles.speciesNameBlock}>
            <Text style={[styles.speciesCommon, { color: sp.textColor }]}>
              {sp.commonName}
            </Text>
            <Text style={[styles.speciesScientific, { color: `${sp.textColor}80` }]}>
              {sp.scientificName}
            </Text>
          </View>
          {sp.live ? (
            <LinearGradient
              colors={["rgba(82,183,136,0.22)", "rgba(82,183,136,0.12)"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.liveBadge}
            >
              <View style={styles.liveDot} />
              <Text style={styles.liveBadgeText}>ACTIVE</Text>
            </LinearGradient>
          ) : (
            <View style={styles.soonBadge}>
              <Text style={styles.soonBadgeText}>SOON</Text>
            </View>
          )}
        </View>

        <Text style={[styles.speciesTagline, { color: `${sp.textColor}70` }]}>
          {sp.tagline}
        </Text>

        <View style={styles.speciesStatsRow}>
          {sp.stats.map((s, i) => (
            <View key={s.label} style={styles.speciesStat}>
              <Text style={[styles.speciesStatValue, { color: sp.accentColor }]}>
                {s.value}
              </Text>
              <Text style={[styles.speciesStatLabel, { color: `${sp.textColor}60` }]}>
                {s.label}
              </Text>
              {i < sp.stats.length - 1 && (
                <View
                  style={[
                    styles.speciesStatDivider,
                    { backgroundColor: `${sp.textColor}15` },
                  ]}
                />
              )}
            </View>
          ))}
        </View>

        <View style={styles.speciesFooter}>
          <Text style={[styles.speciesFamily, { color: `${sp.textColor}45` }]}>
            {sp.family}
          </Text>
          <LinearGradient
            colors={[`${sp.accentColor}22`, `${sp.accentColor}10`]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.speciesArrow}
          >
            <Ionicons name="arrow-forward" size={14} color={sp.accentColor} />
          </LinearGradient>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  bgDecor: {
    ...StyleSheet.absoluteFill,
    overflow: "hidden",
  },
  bgOrb: {
    position: "absolute",
    borderRadius: 999,
  },
  bgOrbTop: {
    width: 220,
    height: 220,
    top: 90,
    right: -80,
    backgroundColor: "rgba(149, 213, 178, 0.1)",
  },
  bgOrbBottom: {
    width: 180,
    height: 180,
    bottom: 100,
    left: -70,
    backgroundColor: "rgba(56, 189, 248, 0.08)",
  },
  headerActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 14,
    gap: 14,
  },
  heroBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.52)",
    padding: 16,
    overflow: "hidden",
    ...shadows.card,
  },
  heroDecor: {
    ...StyleSheet.absoluteFill,
  },
  heroOrb: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(116, 198, 157, 0.14)",
    top: -30,
    right: -20,
  },
  heroIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.82)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.42)",
    ...shadows.badge,
  },
  heroCopy: {
    flex: 1,
    gap: 4,
  },
  heroTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: -0.2,
  },
  heroText: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
  },
  statPill: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    borderRadius: radii.input,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 6,
    ...shadows.badge,
  },
  statPillIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontSize: 17,
    fontWeight: "800",
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textMuted,
    textAlign: "center",
  },
  introChips: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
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
  chipGreen: {
    backgroundColor: "#F3FAF6",
    borderColor: "rgba(183, 228, 199, 0.52)",
  },
  chipBlue: {
    backgroundColor: "#F4FAFF",
    borderColor: "rgba(186, 230, 253, 0.5)",
  },
  chipAmber: {
    backgroundColor: "#FFFCF5",
    borderColor: "rgba(253, 230, 138, 0.48)",
  },
  introChipText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  chipTextBlue: {
    color: "#0284C7",
  },
  chipTextAmber: {
    color: "#B45309",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  sectionCount: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  sectionCountText: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.primary,
  },
  speciesCard: {
    borderRadius: radii.card,
    padding: 20,
    marginBottom: layout.cardGap,
    gap: 12,
    overflow: "hidden",
    ...shadows.button,
  },
  speciesDecor: {
    ...StyleSheet.absoluteFill,
  },
  speciesOrb: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    top: -40,
    right: -30,
  },
  speciesTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  speciesIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  speciesNameBlock: {
    flex: 1,
    gap: 2,
  },
  speciesCommon: {
    fontSize: 18,
    fontWeight: "800",
  },
  speciesScientific: {
    fontSize: 12,
    fontStyle: "italic",
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: radii.badge,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(82,183,136,0.3)",
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.healthy,
  },
  liveBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: colors.healthy,
    letterSpacing: 0.8,
  },
  soonBadge: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: radii.badge,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  soonBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: "rgba(255,255,255,0.45)",
    letterSpacing: 0.8,
  },
  speciesTagline: {
    fontSize: 12,
    lineHeight: 17,
  },
  speciesStatsRow: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 14,
    paddingVertical: 12,
    position: "relative",
  },
  speciesStat: {
    flex: 1,
    alignItems: "center",
    gap: 3,
    position: "relative",
  },
  speciesStatValue: {
    fontSize: 18,
    fontWeight: "800",
  },
  speciesStatLabel: {
    fontSize: 10,
    fontWeight: "600",
  },
  speciesStatDivider: {
    position: "absolute",
    right: 0,
    top: "10%",
    bottom: "10%",
    width: 1,
  },
  speciesFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
    paddingTop: 10,
  },
  speciesFamily: {
    fontSize: 10,
    fontStyle: "italic",
    letterSpacing: 0.3,
  },
  speciesArrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },

  compareCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radii.card,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: "rgba(186, 230, 253, 0.48)",
    ...shadows.card,
  },
  compareIconWrap: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(186, 230, 253, 0.42)",
  },
  compareBody: {
    flex: 1,
    gap: 3,
  },
  compareTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0369A1",
  },
  compareSub: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 16,
  },
  compareArrow: {
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.72)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(186, 230, 253, 0.36)",
  },
  expansionNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.42)",
    marginBottom: 8,
  },
  expansionIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.72)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.36)",
  },
  expansionText: {
    flex: 1,
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
  },

  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
