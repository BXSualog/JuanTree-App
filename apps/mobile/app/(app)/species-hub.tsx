import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ComponentProps } from "react";
import { ScreenHeader } from "../../components/ScreenHeader";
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

  return (
    <View style={styles.root}>
      <ScreenHeader
        eyebrow="Fragrance portfolio"
        title="Crop Intelligence"
        subtitle="Species-specific agronomic modules for your aromatic crops"
        showBrand={false}
        showNotifications={false}
        showProfile={false}
        showBack
        rightAction={
          <Pressable
            style={({ pressed }) => [styles.headerActionBtn, pressed && styles.pressed]}
            onPress={() => router.push("/(app)/species-compare")}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Compare species"
          >
            <Ionicons name="bar-chart-outline" size={20} color={colors.text} />
          </Pressable>
        }
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Intro */}
        <View style={styles.introSection}>
          <Text style={styles.introText}>
            Species-specific agronomic intelligence across your fragrance and
            flavour raw material portfolio.
          </Text>
          <View style={styles.introChips}>
            <View style={styles.introChip}>
              <Ionicons name="leaf" size={12} color={colors.primary} />
              <Text style={styles.introChipText}>3 Species</Text>
            </View>
            <View style={styles.introChip}>
              <Ionicons name="location-outline" size={12} color={colors.primary} />
              <Text style={styles.introChipText}>Philippine Terroir</Text>
            </View>
            <View style={styles.introChip}>
              <Ionicons name="flask-outline" size={12} color={colors.primary} />
              <Text style={styles.introChipText}>Fragrance-First</Text>
            </View>
          </View>
        </View>

        {/* Species cards */}
        <Text style={styles.sectionLabel}>AROMATIC SPECIES MODULES</Text>
        {SPECIES.map((sp) => (
          <SpeciesCard key={sp.id} species={sp} />
        ))}

        {/* Compare CTA */}
        <Pressable
          style={({ pressed }) => [
            styles.compareCard,
            pressed && styles.pressed,
          ]}
          onPress={() => router.push("/(app)/species-compare")}
          accessibilityRole="button"
        >
          <View style={styles.compareIconWrap}>
            <Ionicons name="bar-chart" size={22} color={colors.primary} />
          </View>
          <View style={styles.compareBody}>
            <Text style={styles.compareTitle}>Multi-Species Comparison</Text>
            <Text style={styles.compareSub}>
              Side-by-side health, yield, and ROI performance across all crops
            </Text>
          </View>
          <Ionicons
            name="arrow-forward"
            size={18}
            color={colors.primaryLight}
          />
        </Pressable>

        {/* Expansion note */}
        <View style={styles.expansionNote}>
          <Ionicons
            name="time-outline"
            size={14}
            color={colors.textMuted}
          />
          <Text style={styles.expansionText}>
            Ylang-ylang and Vetiver modules activate when trees are registered
            to your portfolio. Full predictive models deploy in Year 2 alongside
            IoT sensor integration.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function SpeciesCard({ species: sp }: { species: SpeciesCard }) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.speciesCard,
        { backgroundColor: sp.cardBg },
        pressed && styles.pressed,
      ]}
      onPress={() =>
        router.push(sp.route as Parameters<typeof router.push>[0])
      }
      accessibilityRole="button"
      accessibilityLabel={`${sp.commonName} module`}
    >
      {/* Top row */}
      <View style={styles.speciesTop}>
        <View
          style={[
            styles.speciesIconWrap,
            { backgroundColor: `${sp.accentColor}22` },
          ]}
        >
          <Ionicons name={sp.icon} size={22} color={sp.accentColor} />
        </View>
        <View style={styles.speciesNameBlock}>
          <Text style={[styles.speciesCommon, { color: sp.textColor }]}>
            {sp.commonName}
          </Text>
          <Text
            style={[
              styles.speciesScientific,
              { color: `${sp.textColor}80` },
            ]}
          >
            {sp.scientificName}
          </Text>
        </View>
        {sp.live ? (
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveBadgeText}>ACTIVE</Text>
          </View>
        ) : (
          <View style={styles.soonBadge}>
            <Text style={styles.soonBadgeText}>SOON</Text>
          </View>
        )}
      </View>

      {/* Tagline */}
      <Text style={[styles.speciesTagline, { color: `${sp.textColor}70` }]}>
        {sp.tagline}
      </Text>

      {/* Stats row */}
      <View style={styles.speciesStatsRow}>
        {sp.stats.map((s, i) => (
          <View key={s.label} style={styles.speciesStat}>
            <Text
              style={[styles.speciesStatValue, { color: sp.accentColor }]}
            >
              {s.value}
            </Text>
            <Text
              style={[
                styles.speciesStatLabel,
                { color: `${sp.textColor}60` },
              ]}
            >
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

      {/* Footer */}
      <View style={styles.speciesFooter}>
        <Text
          style={[styles.speciesFamily, { color: `${sp.textColor}45` }]}
        >
          {sp.family}
        </Text>
        <View style={styles.speciesArrow}>
          <Ionicons name="arrow-forward" size={14} color={sp.accentColor} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },

  /* Header action */
  headerActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.badge,
  },

  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 8,
  },

  /* Intro */
  introSection: {
    paddingBottom: 18,
    gap: 10,
  },
  introText: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 19,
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
    backgroundColor: colors.mint,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  introChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primaryDark,
  },

  sectionLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.3,
    color: colors.textMuted,
    marginBottom: 12,
  },

  /* Species card */
  speciesCard: {
    borderRadius: radii.card,
    padding: 20,
    marginBottom: layout.cardGap,
    gap: 12,
    ...shadows.button,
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
    backgroundColor: "rgba(82,183,136,0.18)",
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

  /* Compare CTA */
  compareCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 18,
    gap: 14,
    marginBottom: layout.cardGap,
    ...shadows.card,
  },
  compareIconWrap: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  compareBody: {
    flex: 1,
    gap: 3,
  },
  compareTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  compareSub: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 16,
  },

  /* Expansion note */
  expansionNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: colors.mintSoft,
    borderRadius: radii.input,
    padding: 12,
    marginBottom: 8,
  },
  expansionText: {
    flex: 1,
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
  },

  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
