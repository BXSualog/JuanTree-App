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
import { shadows } from "../../../constants/shadows";
import {
  formatFullScientificName,
  searchNativeSpecies,
  type NativeSpeciesCatalog,
  type PhotoTag,
} from "../../../constants/speciesReferenceImages";
import {
  getSpeciesCardTheme,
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
              <Ionicons name="images" size={18} color={colors.sage} />
              <Text style={styles.headerTitle}>Native Images</Text>
            </View>
            <Text style={styles.headerSub}>
              Philippine reference atlas for field identification
            </Text>
          </View>
          <View style={styles.headerBtnSpacer} />
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{species.length}</Text>
            <Text style={styles.statLabel}>Species</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{totalPhotos}</Text>
            <Text style={styles.statLabel}>Reference photos</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statCard}>
            <Ionicons name="cloud-offline-outline" size={18} color={colors.primary} />
            <Text style={styles.statLabel}>Offline-ready</Text>
          </View>
        </View>

        <View style={styles.searchWrap}>
          <View style={styles.searchIconWrap}>
            <Ionicons name="search-outline" size={17} color={colors.primary} />
          </View>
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
        </View>

        <View style={styles.chipRow}>
          <Chip icon="location-outline" label="PH native species" />
          <Chip icon="leaf-outline" label="Field identification" />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Browse species</Text>
          <View style={styles.sectionCount}>
            <Text style={styles.sectionCountText}>{species.length}</Text>
          </View>
        </View>

        {species.length === 0 ? (
          <View style={styles.emptyWrap}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="search-outline" size={26} color={colors.primary} />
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
          </View>
        ) : (
          <View style={styles.grid}>
            {species.map((sp) => (
              <SpeciesGridCard key={sp.id} species={sp} />
            ))}
          </View>
        )}

        <View style={styles.footerNote}>
          <View style={styles.footerIconWrap}>
            <Ionicons
              name="information-circle-outline"
              size={15}
              color={colors.primary}
            />
          </View>
          <Text style={styles.footerText}>
            Reference photos support field identification. Replace with
            plantation-verified photos as your library grows.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function Chip({
  icon,
  label,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
}) {
  return (
    <View style={styles.chip}>
      <Ionicons name={icon} size={11} color={colors.primary} />
      <Text style={styles.chipText}>{label}</Text>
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
      <Pressable
        style={({ pressed }) => [pressed && styles.pressed]}
        onPress={openDetail}
        accessibilityRole="button"
        accessibilityLabel={`${sp.common}, ${formatFullScientificName(sp.scientificName, sp.scientificAuthor)}, Philippine species reference photos`}
      >
        <View style={styles.cardImageWrap}>
          <Image source={sp.heroSource} style={styles.cardImage} resizeMode="cover" />
          <LinearGradient
            colors={["transparent", "rgba(27, 67, 50, 0.42)"]}
            style={styles.cardImageGradient}
          />
          <View style={[styles.photoCountPill, { borderColor: theme.pillBorder }]}>
            <Ionicons name="images-outline" size={11} color={theme.accent} />
            <Text style={[styles.photoCount, { color: theme.accent }]}>
              {sp.photos.length} photo{sp.photos.length !== 1 ? "s" : ""}
            </Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.cardTop}>
            <View style={styles.cardTitles}>
              <Text style={styles.cardCommon}>{sp.common}</Text>
              {sp.commonAliases?.[0] ? (
                <Text style={styles.cardAlias}>also {sp.commonAliases[0]}</Text>
              ) : null}
              <ScientificNameText
                name={sp.scientificName}
                author={sp.scientificAuthor}
                style={styles.cardScientific}
              />
            </View>
            {!sp.live ? (
              <View style={styles.soonBadge}>
                <Text style={styles.soonBadgeText}>SOON</Text>
              </View>
            ) : null}
          </View>

          {sp.isFragranceSpecies ? (
            <View style={styles.fragranceBadge}>
              <Ionicons name="sparkles" size={10} color="#B45309" />
              <Text style={styles.fragranceText}>Fragrance species</Text>
            </View>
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
            <Text style={styles.cardActionText}>View reference photos</Text>
            <View style={[styles.cardActionIcon, { backgroundColor: `${theme.accent}14` }]}>
              <Ionicons name="arrow-forward" size={14} color={theme.accent} />
            </View>
          </View>
        </View>
      </Pressable>

      <View style={styles.cardFooter}>
        <Pressable
          style={({ pressed }) => [styles.wikiLink, pressed && styles.pressed]}
          onPress={() => Linking.openURL(sp.wikipediaUrl).catch(() => {})}
          accessibilityRole="link"
          accessibilityLabel={`Read about ${sp.common} on Wikipedia`}
        >
          <Ionicons name="open-outline" size={13} color={colors.primaryLight} />
          <Text style={styles.wikiLinkText}>Wikipedia</Text>
        </Pressable>
      </View>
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
    textAlign: "center",
    lineHeight: 16,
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
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 16,
    gap: 14,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    paddingHorizontal: 8,
    ...shadows.badge,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.text,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textMuted,
    textAlign: "center",
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: colors.border,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...shadows.badge,
  },
  searchIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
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
    backgroundColor: colors.mintSoft,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.primaryDark,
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
    ...shadows.card,
  },
  cardImageWrap: {
    height: 148,
    position: "relative",
  },
  cardImage: {
    width: "100%",
    height: "100%",
  },
  cardImageGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  photoCountPill: {
    position: "absolute",
    bottom: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.94)",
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
    gap: 2,
  },
  cardCommon: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: -0.2,
  },
  cardAlias: {
    fontSize: 11,
    color: colors.textMuted,
  },
  cardScientific: {
    fontSize: 12,
    color: colors.textMuted,
  },
  cardAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  cardActionText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
  cardActionIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  cardFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.inputBg,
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
    color: colors.primaryLight,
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
    backgroundColor: "#FFFBF5",
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.5)",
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
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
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
    backgroundColor: colors.mintSoft,
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  footerIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  footerText: {
    flex: 1,
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
