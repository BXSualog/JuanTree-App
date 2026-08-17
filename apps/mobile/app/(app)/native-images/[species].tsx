import { useMemo, type ComponentProps, type ReactNode } from "react";
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HubScreenHeader } from "../../../components/HubScreenHeader";
import { shadows } from "../../../constants/shadows";
import {
  getSpeciesById,
  PHOTO_SET_LABELS,
  type PhotoSetCategory,
  type ReferencePhoto,
} from "../../../constants/speciesReferenceImages";
import {
  CATEGORY_THEMES,
  getSpeciesCardTheme,
  LINK_CHROME,
  PAGE_CHROME,
  TAG_THEMES,
} from "../../../constants/nativeImagesTheme";
import { colors, layout, radii } from "../../../constants/theme";

const CATEGORY_ORDER: PhotoSetCategory[] = [
  "identification",
  "health",
  "inoculation",
];

export default function NativeSpeciesDetailScreen() {
  const insets = useSafeAreaInsets();
  const { species: speciesId } = useLocalSearchParams<{ species: string }>();
  const species = useMemo(
    () => (speciesId ? getSpeciesById(speciesId) : undefined),
    [speciesId],
  );

  if (!species) {
    return (
      <View style={[styles.root, styles.center]}>
        <LinearGradient
          colors={["#F7FCF8", colors.background, "#ECF7F0"]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.emptyIconWrap}>
          <Ionicons name="leaf-outline" size={32} color={colors.primary} />
        </View>
        <Text style={styles.emptyTitle}>Species not found</Text>
        <Text style={styles.emptyText}>
          This reference entry may have moved or is not yet in the atlas.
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

  const grouped = CATEGORY_ORDER.map((category) => ({
    category,
    label: PHOTO_SET_LABELS[category],
    photos: species.photos.filter((p) => p.category === category),
  })).filter((g) => g.photos.length > 0);

  const heroTheme = getSpeciesCardTheme(species.id);
  const totalPhotos = species.photos.length;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["#F7FCF8", colors.background, "#ECF7F0"]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      <HubScreenHeader
        icon="leaf"
        title={species.common}
        subtitle={
          species.commonAliases?.[0]
            ? `also ${species.commonAliases[0]}`
            : species.scientificName
        }
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.heroWrap, { borderColor: heroTheme.border }]}>
          <Image
            source={species.heroSource}
            style={styles.heroImage}
            resizeMode="cover"
          />
          <LinearGradient
            colors={["transparent", "rgba(27, 67, 50, 0.62)"]}
            style={styles.heroImageGradient}
          />
          <View style={styles.heroOverlay}>
            <Text style={styles.heroTitle}>{species.common}</Text>
            <Text style={styles.heroScientific}>
              {species.scientificName}
              {species.scientificAuthor ? ` ${species.scientificAuthor}` : ""}
            </Text>
            <View style={styles.heroBadges}>
              {species.isFragranceSpecies ? (
                <LinearGradient
                  colors={["#FFFBF5", "#FEF3C7"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.fragranceBadge, { borderColor: PAGE_CHROME.fragrance }]}
                >
                  <Ionicons name="sparkles" size={11} color="#B45309" />
                  <Text style={styles.fragranceText}>Fragrance species</Text>
                </LinearGradient>
              ) : null}
              <LinearGradient
                colors={[...heroTheme.photoPill]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.familyBadge, { borderColor: heroTheme.softBorder }]}
              >
                <Ionicons name="git-network-outline" size={11} color={heroTheme.accent} />
                <Text style={[styles.familyText, { color: heroTheme.accent }]}>
                  {species.family}
                </Text>
              </LinearGradient>
            </View>
          </View>
        </View>

        <View style={styles.quickStatsRow}>
          <QuickStat
            icon="images-outline"
            label="Photos"
            value={String(totalPhotos)}
            colors={["#F3FAF6", "#E4F3EA"]}
            accent={heroTheme.accent}
            border={heroTheme.softBorder}
          />
          <QuickStat
            icon="layers-outline"
            label="Categories"
            value={String(grouped.length)}
            colors={["#F4FAFF", "#E0F2FE"]}
            accent="#0284C7"
            border="rgba(186, 230, 253, 0.5)"
          />
          <QuickStat
            icon="pricetag-outline"
            label="Tags"
            value={String(species.summaryTags.length)}
            colors={["#FFFCF5", "#FEF3C7"]}
            accent="#B45309"
            border="rgba(253, 230, 138, 0.48)"
          />
        </View>

        <Pressable
          style={({ pressed }) => [pressed && styles.pressed]}
          onPress={() =>
            router.push({
              pathname: "/(app)/native-images/compare",
              params: { speciesId: species.id },
            })
          }
          accessibilityRole="button"
          accessibilityLabel={`Compare your photo with ${species.common}`}
        >
          <LinearGradient
            colors={["#F5F3FF", "#EDE9FE"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.compareLink, { borderColor: "rgba(216, 180, 254, 0.5)" }]}
          >
            <View style={styles.compareLinkIconWrap}>
              <Ionicons name="swap-horizontal-outline" size={16} color="#7C3AED" />
            </View>
            <View style={styles.compareLinkBody}>
              <Text style={styles.compareLinkTitle}>Side-by-side compare</Text>
              <Text style={styles.compareLinkSub}>
                Match your field photo against this reference
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#7C3AED" />
          </LinearGradient>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.wikiLink, pressed && styles.pressed]}
          onPress={() => Linking.openURL(species.wikipediaUrl).catch(() => {})}
          accessibilityRole="link"
          accessibilityLabel={`Read about ${species.common} on Wikipedia`}
        >
          <LinearGradient
            colors={["#F4FAFF", "#E0F2FE"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.wikiLinkInner, { borderColor: LINK_CHROME.wiki.outer }]}
          >
            <View
              style={[styles.linkIconWrap, { borderColor: LINK_CHROME.wiki.inner }]}
            >
              <Ionicons name="open-outline" size={14} color="#0284C7" />
            </View>
            <Text style={styles.wikiLinkText}>Read about {species.common} on Wikipedia</Text>
          </LinearGradient>
        </Pressable>

        {species.cropIntelligenceRoute ? (
          <Pressable
            style={({ pressed }) => [pressed && styles.pressed]}
            onPress={() =>
              router.push(
                species.cropIntelligenceRoute as Parameters<typeof router.push>[0],
              )
            }
            accessibilityRole="button"
          >
            <LinearGradient
              colors={["#F3FAF6", "#E8F5EC"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.cropLink, { borderColor: LINK_CHROME.crop.outer }]}
            >
              <View
                style={[styles.cropLinkIconWrap, { borderColor: LINK_CHROME.crop.inner }]}
              >
                <Ionicons name="leaf" size={16} color={colors.primary} />
              </View>
              <View style={styles.cropLinkBody}>
                <Text style={styles.cropLinkTitle}>Crop Intelligence module</Text>
                <Text style={styles.cropLinkSub}>
                  Inoculation, yield, and species-specific workflows
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.primaryLight} />
            </LinearGradient>
          </Pressable>
        ) : null}

        {grouped.map((group) => (
          <CategorySection key={group.category} category={group.category} label={group.label}>
            {group.photos.map((photo) => (
              <PhotoPanel key={photo.id} photo={photo} category={group.category} />
            ))}
          </CategorySection>
        ))}
      </ScrollView>
    </View>
  );
}

function QuickStat({
  icon,
  label,
  value,
  colors: gradientColors,
  accent,
  border,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  value: string;
  colors: readonly [string, string];
  accent: string;
  border: string;
}) {
  return (
    <LinearGradient
      colors={[...gradientColors]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.quickStat, { borderColor: border }]}
    >
      <Ionicons name={icon} size={14} color={accent} />
      <Text style={[styles.quickStatValue, { color: accent }]}>{value}</Text>
      <Text style={styles.quickStatLabel}>{label}</Text>
    </LinearGradient>
  );
}

function CategorySection({
  category,
  label,
  children,
}: {
  category: PhotoSetCategory;
  label: string;
  children: ReactNode;
}) {
  const theme = CATEGORY_THEMES[category];

  return (
    <LinearGradient
      colors={[...theme.gradient]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.section, { borderColor: theme.border }]}
    >
      <View style={styles.sectionDecor} pointerEvents="none">
        <View style={[styles.sectionOrb, { backgroundColor: theme.orb }]} />
      </View>

      <View style={styles.sectionHeader}>
        <View
          style={[
            styles.sectionIconWrap,
            { backgroundColor: theme.iconBg, borderColor: theme.iconBorder },
          ]}
        >
          <Ionicons name={theme.icon} size={14} color={theme.accent} />
        </View>
        <View style={styles.sectionHeaderText}>
          <Text style={styles.sectionLabel}>{label}</Text>
          <Text style={styles.sectionSub}>Reference photos for field use</Text>
        </View>
      </View>

      <View style={styles.sectionContent}>{children}</View>
    </LinearGradient>
  );
}

function PhotoPanel({
  photo,
  category,
}: {
  photo: ReferencePhoto;
  category: PhotoSetCategory;
}) {
  const theme = CATEGORY_THEMES[category];

  return (
    <View style={[styles.photoPanel, { borderColor: theme.panelBorder }]}>
      <View style={[styles.photoImageWrap, { borderColor: theme.imageBorder }]}>
        <Image source={photo.source} style={styles.photoImage} resizeMode="cover" />
      </View>
      <View style={styles.photoBody}>
        <Text style={styles.photoCaption}>{photo.caption}</Text>
        <View
          style={[
            styles.tipRow,
            {
              backgroundColor: `${theme.accent}10`,
              borderColor: theme.tipBorder,
            },
          ]}
        >
          <View
            style={[
              styles.tipIconWrap,
              { backgroundColor: `${theme.accent}16`, borderColor: theme.softBorder },
            ]}
          >
            <Ionicons name="bulb-outline" size={13} color={theme.accent} />
          </View>
          <Text style={styles.tipText}>{photo.idTip}</Text>
        </View>
        <View style={styles.tagRow}>
          {photo.tags.map((tag) => {
            const tagTheme = TAG_THEMES[tag];
            return (
              <View
                key={tag}
                style={[
                  styles.tag,
                  { backgroundColor: tagTheme.bg, borderColor: tagTheme.border },
                ]}
              >
                <Text style={[styles.tagText, { color: tagTheme.color }]}>{tag}</Text>
              </View>
            );
          })}
        </View>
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
    gap: 10,
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 14,
    gap: layout.cardGap,
  },
  heroWrap: {
    height: 220,
    borderRadius: radii.card,
    overflow: "hidden",
    borderWidth: 1,
    position: "relative",
    ...shadows.card,
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  heroImageGradient: {
    ...StyleSheet.absoluteFill,
  },
  heroOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    gap: 6,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.surface,
    letterSpacing: -0.4,
    textShadowColor: "rgba(27, 67, 50, 0.35)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  heroScientific: {
    fontSize: 12,
    fontStyle: "italic",
    fontWeight: "600",
    color: "rgba(255,255,255,0.88)",
  },
  heroBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  quickStatsRow: {
    flexDirection: "row",
    gap: 10,
  },
  quickStat: {
    flex: 1,
    alignItems: "center",
    gap: 3,
    borderRadius: radii.input,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    ...shadows.badge,
  },
  quickStatValue: {
    fontSize: 16,
    fontWeight: "800",
  },
  quickStatLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textMuted,
  },
  compareLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    ...shadows.badge,
  },
  compareLinkIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    borderColor: "rgba(216, 180, 254, 0.42)",
    alignItems: "center",
    justifyContent: "center",
  },
  compareLinkBody: {
    flex: 1,
    gap: 2,
  },
  compareLinkTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6D28D9",
  },
  compareLinkSub: {
    fontSize: 11,
    color: colors.textMuted,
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
  familyBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
  },
  familyText: {
    fontSize: 11,
    fontWeight: "600",
    fontStyle: "italic",
  },
  wikiLink: {
    alignSelf: "stretch",
  },
  wikiLinkInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
  },
  linkIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  wikiLinkText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: "#0284C7",
  },
  cropLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    ...shadows.badge,
  },
  cropLinkIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cropLinkBody: {
    flex: 1,
    gap: 2,
  },
  cropLinkTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  cropLinkSub: {
    fontSize: 11,
    color: colors.textMuted,
  },
  section: {
    borderRadius: radii.card,
    padding: 14,
    borderWidth: 1,
    overflow: "hidden",
    gap: 12,
    ...shadows.card,
  },
  sectionDecor: {
    ...StyleSheet.absoluteFill,
  },
  sectionOrb: {
    position: "absolute",
    width: 90,
    height: 90,
    borderRadius: 45,
    top: -28,
    right: -16,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    zIndex: 1,
  },
  sectionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  sectionHeaderText: {
    flex: 1,
    gap: 2,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
  },
  sectionSub: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
  },
  sectionContent: {
    gap: layout.cardGap,
    zIndex: 1,
  },
  photoPanel: {
    backgroundColor: "rgba(255,255,255,0.72)",
    borderRadius: radii.card,
    overflow: "hidden",
    borderWidth: 1,
    ...shadows.badge,
  },
  photoImageWrap: {
    borderBottomWidth: 1,
  },
  photoImage: {
    width: "100%",
    height: 160,
  },
  photoBody: {
    padding: 14,
    gap: 8,
  },
  photoCaption: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
    lineHeight: 19,
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
  },
  tipIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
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
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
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
    backgroundColor: colors.primary,
    ...shadows.button,
  },
  emptyBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.surface,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
