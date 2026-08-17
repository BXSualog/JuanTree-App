import { useMemo, useState, type ComponentProps } from "react";
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HubScreenHeader } from "../../../components/HubScreenHeader";
import { shadows } from "../../../constants/shadows";
import {
  formatFullScientificName,
  searchNativeSpecies,
  type NativeSpeciesCatalog,
  type PhotoTag,
} from "../../../constants/speciesReferenceImages";
import {
  getSpeciesCardTheme,
  PAGE_CHROME,
  TAG_THEMES,
} from "../../../constants/nativeImagesTheme";
import { colors, layout, radii } from "../../../constants/theme";
import { ScientificNameText } from "../../../components/ScientificNameText";

export default function NativeImagesScreen() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");

  const species = useMemo(
    () => searchNativeSpecies(query),
    [query],
  );

  const totalPhotos = useMemo(
    () => species.reduce((sum, sp) => sum + sp.photos.length, 0),
    [species],
  );

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["#F7FCF8", colors.background, "#ECF7F0"]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.bgDecor} pointerEvents="none">
        <View style={[styles.bgOrb, styles.bgOrbTop]} />
        <View style={[styles.bgOrb, styles.bgOrbBottom]} />
      </View>

      <HubScreenHeader
        icon="images"
        title="Native Images"
        subtitle="Philippine reference atlas for field identification"
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <LinearGradient
          colors={["#F3FAF6", "#E8F5EC", "#DFF2E6"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.heroBanner, { borderColor: PAGE_CHROME.search.outer }]}
        >
          <View style={styles.heroDecor} pointerEvents="none">
            <View style={styles.heroOrb} />
          </View>
          <View style={styles.heroIconWrap}>
            <Ionicons name="leaf" size={22} color={colors.primary} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>Field identification atlas</Text>
            <Text style={styles.heroText}>
              Browse leaf, bark, and canopy reference photos for Philippine native
              trees — works offline in the field.
            </Text>
          </View>
        </LinearGradient>

        <View style={styles.statsRow}>
          <StatPill
            icon="git-network-outline"
            value={String(species.length)}
            label="Species"
            colors={["#F3FAF6", "#E4F3EA"]}
            accent="#40916C"
            border={PAGE_CHROME.search.outer}
          />
          <StatPill
            icon="images-outline"
            value={String(totalPhotos)}
            label="Photos"
            colors={["#F4FAFF", "#E0F2FE"]}
            accent="#0284C7"
            border={PAGE_CHROME.section.outer}
          />
          <StatPill
            icon="cloud-offline-outline"
            value="✓"
            label="Offline"
            colors={["#FFFCF5", "#FEF3C7"]}
            accent="#B45309"
            border={PAGE_CHROME.footer.outer}
          />
        </View>

        <LinearGradient
          colors={["#FFFFFF", "#F8FCF9"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.searchWrap, { borderColor: PAGE_CHROME.search.outer }]}
        >
          <LinearGradient
            colors={["#E9F7EC", "#D8F3DC"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.searchIconWrap, { borderColor: PAGE_CHROME.search.inner }]}
          >
            <Ionicons name="search-outline" size={17} color={colors.primary} />
          </LinearGradient>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search species, scientific name, or tag…"
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search native species"
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery("")}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </LinearGradient>

        <View style={styles.chipRow}>
          <Chip icon="location-outline" label="PH native species" tint="green" />
          <Chip icon="leaf-outline" label="Field identification" tint="blue" />
          <Chip icon="camera-outline" label="Leaf · Bark · Canopy" tint="amber" />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Browse species</Text>
          <View style={styles.sectionCount}>
            <Text style={styles.sectionCountText}>{species.length}</Text>
          </View>
        </View>

        {species.length === 0 ? (
          <LinearGradient
            colors={["#FAF5FF", "#F5F3FF", "#EDE9FE"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.emptyWrap}
          >
            <View style={styles.emptyIconWrap}>
              <Ionicons name="search-outline" size={26} color="#7C3AED" />
            </View>
            <Text style={styles.emptyTitle}>No matches found</Text>
            <Text style={styles.emptyText}>
              Try a common name, scientific name, or tag like Leaf or Bark.
            </Text>
            {query.length > 0 ? (
              <Pressable
                style={({ pressed }) => [styles.emptyBtn, pressed && styles.pressed]}
                onPress={() => setQuery("")}
              >
                <Text style={styles.emptyBtnText}>Clear search</Text>
              </Pressable>
            ) : null}
          </LinearGradient>
        ) : (
          <View style={styles.grid}>
            {species.map((sp) => (
              <SpeciesGridCard key={sp.id} species={sp} />
            ))}
          </View>
        )}

        <LinearGradient
          colors={["#FFFCF5", "#FFF7E8"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.footerNote, { borderColor: PAGE_CHROME.footer.outer }]}
        >
          <LinearGradient
            colors={["#FFFFFF", "#FEF9E7"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.footerIconWrap, { borderColor: PAGE_CHROME.footer.inner }]}
          >
            <Ionicons
              name="information-circle-outline"
              size={15}
              color="#B45309"
            />
          </LinearGradient>
          <Text style={styles.footerText}>
            Reference photos support field identification. Replace with
            plantation-verified photos as your library grows.
          </Text>
        </LinearGradient>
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
  icon: ComponentProps<typeof Ionicons>["name"];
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

function Chip({
  icon,
  label,
  tint,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  tint: "green" | "blue" | "amber";
}) {
  const tintStyle =
    tint === "blue"
      ? styles.chipBlue
      : tint === "amber"
        ? styles.chipAmber
        : styles.chipGreen;

  return (
    <View style={[styles.chip, tintStyle]}>
      <Ionicons
        name={icon}
        size={11}
        color={
          tint === "blue" ? "#0284C7" : tint === "amber" ? "#B45309" : colors.primary
        }
      />
      <Text
        style={[
          styles.chipText,
          tint === "blue" && styles.chipTextBlue,
          tint === "amber" && styles.chipTextAmber,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

function SpeciesGridCard({ species: sp }: { species: NativeSpeciesCatalog }) {
  const theme = getSpeciesCardTheme(sp.id);

  function openDetail() {
    router.push({
      pathname: "/(app)/native-images/[species]",
      params: { species: sp.id },
    });
  }

  return (
    <View style={[styles.card, { borderColor: theme.border }]}>
      <View style={[styles.cardAccentBar, { backgroundColor: theme.accent }]} />
      <Pressable
        style={({ pressed }) => [pressed && styles.pressed]}
        onPress={openDetail}
        accessibilityRole="button"
        accessibilityLabel={`${sp.common}, ${formatFullScientificName(sp.scientificName, sp.scientificAuthor)}, Philippine species reference photos`}
      >
        <View style={styles.cardImageWrap}>
          <Image source={sp.heroSource} style={styles.cardImage} resizeMode="cover" />
          <LinearGradient
            colors={["transparent", "rgba(27, 67, 50, 0.55)"]}
            style={styles.cardImageGradient}
          />
          <View style={styles.cardImageOverlay}>
            <Text style={styles.cardImageTitle}>{sp.common}</Text>
            {sp.commonAliases?.[0] ? (
              <Text style={styles.cardImageAlias}>also {sp.commonAliases[0]}</Text>
            ) : null}
          </View>
          <LinearGradient
            colors={[...theme.photoPill]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.photoCountPill, { borderColor: theme.pillBorder }]}
          >
            <Ionicons name="images-outline" size={11} color={theme.accent} />
            <Text style={[styles.photoCount, { color: theme.accent }]}>
              {sp.photos.length} photo{sp.photos.length !== 1 ? "s" : ""}
            </Text>
          </LinearGradient>
        </View>

        <LinearGradient
          colors={[...theme.gradient]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.cardBody}
        >
          <View style={styles.cardTop}>
            <View style={styles.cardTitles}>
              <ScientificNameText
                name={sp.scientificName}
                author={sp.scientificAuthor}
                style={styles.cardScientific}
              />
              <Text style={styles.cardFamily}>{sp.family}</Text>
            </View>
            {!sp.live ? (
              <View style={styles.soonBadge}>
                <Text style={styles.soonBadgeText}>SOON</Text>
              </View>
            ) : null}
          </View>

          {sp.isFragranceSpecies ? (
            <LinearGradient
              colors={["#FFFBF5", "#FEF3C7"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.fragranceBadge, { borderColor: PAGE_CHROME.fragrance }]}
            >
              <Ionicons name="sparkles" size={10} color="#B45309" />
              <Text style={styles.fragranceText}>Fragrance species</Text>
            </LinearGradient>
          ) : null}

          <View style={styles.tagRow}>
            {sp.summaryTags
              .filter((tag) => tag !== "Healthy")
              .slice(0, 4)
              .map((tag) => (
              <Tag key={tag} label={tag} />
            ))}
          </View>

          <View style={styles.cardAction}>
            <Text style={[styles.cardActionText, { color: theme.accent }]}>
              View reference photos
            </Text>
            <LinearGradient
              colors={[`${theme.accent}22`, `${theme.accent}10`]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.cardActionIcon, { borderColor: theme.softBorder }]}
            >
              <Ionicons name="arrow-forward" size={14} color={theme.accent} />
            </LinearGradient>
          </View>
        </LinearGradient>
      </Pressable>

      <LinearGradient
        colors={["#FAFCFB", "#F3F7F4"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.cardFooter, { borderTopColor: theme.softBorder }]}
      >
        <Pressable
          style={({ pressed }) => [styles.wikiLink, pressed && styles.pressed]}
          onPress={() => Linking.openURL(sp.wikipediaUrl).catch(() => {})}
          accessibilityRole="link"
          accessibilityLabel={`Read about ${sp.common} on Wikipedia`}
        >
          <Ionicons name="open-outline" size={13} color={theme.accent} />
          <Text style={[styles.wikiLinkText, { color: theme.accent }]}>Wikipedia</Text>
        </Pressable>
      </LinearGradient>
    </View>
  );
}

function Tag({ label }: { label: PhotoTag }) {
  const tagTheme = TAG_THEMES[label];

  return (
    <View
      style={[
        styles.tag,
        { backgroundColor: tagTheme.bg, borderColor: tagTheme.border },
      ]}
    >
      <Text style={[styles.tagText, { color: tagTheme.color }]}>{label}</Text>
    </View>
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
    backgroundColor: colors.watermark,
  },
  bgOrbTop: {
    width: 220,
    height: 220,
    top: 80,
    right: -70,
  },
  bgOrbBottom: {
    width: 180,
    height: 180,
    bottom: 120,
    left: -60,
    backgroundColor: "rgba(149, 213, 178, 0.08)",
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 16,
    gap: 14,
  },
  heroBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: radii.card,
    borderWidth: 1,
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
    borderColor: PAGE_CHROME.search.inner,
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
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: radii.input,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...shadows.badge,
  },
  searchIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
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
  chipText: {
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
  sectionTitle: {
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
  grid: {
    gap: layout.cardGap,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    overflow: "hidden",
    borderWidth: 1,
    position: "relative",
    ...shadows.card,
  },
  cardAccentBar: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    zIndex: 2,
  },
  cardImageWrap: {
    height: 168,
    position: "relative",
  },
  cardImage: {
    width: "100%",
    height: "100%",
  },
  cardImageGradient: {
    ...StyleSheet.absoluteFill,
  },
  cardImageOverlay: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 12,
    gap: 2,
  },
  cardImageTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.surface,
    letterSpacing: -0.3,
    textShadowColor: "rgba(27, 67, 50, 0.35)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  cardImageAlias: {
    fontSize: 11,
    fontWeight: "600",
    color: "rgba(255,255,255,0.82)",
  },
  photoCountPill: {
    position: "absolute",
    top: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: radii.badge,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
  },
  cardBody: {
    padding: 14,
    gap: 8,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  cardTitles: {
    flex: 1,
    gap: 3,
  },
  cardFamily: {
    fontSize: 11,
    fontStyle: "italic",
    color: colors.textMuted,
    fontWeight: "500",
  },
  cardScientific: {
    fontSize: 13,
    color: colors.text,
    fontWeight: "600",
  },
  cardAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(45, 106, 79, 0.12)",
  },
  cardActionText: {
    fontSize: 13,
    fontWeight: "700",
  },
  cardActionIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  cardFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  wikiLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
  },
  wikiLinkText: {
    fontSize: 12,
    fontWeight: "600",
  },
  soonBadge: {
    backgroundColor: colors.mintSoft,
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  soonBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.6,
  },
  fragranceBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
  },
  fragranceText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#B45309",
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  tag: {
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 10,
    fontWeight: "700",
  },
  photoCount: {
    fontSize: 10,
    fontWeight: "700",
  },
  emptyWrap: {
    alignItems: "center",
    paddingVertical: 36,
    paddingHorizontal: 24,
    gap: 8,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: PAGE_CHROME.empty.outer,
    overflow: "hidden",
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: "#FAF5FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
    borderWidth: 1,
    borderColor: PAGE_CHROME.empty.inner,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 18,
  },
  emptyBtn: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.badge,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
  footerNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
  },
  footerIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  footerText: {
    flex: 1,
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
