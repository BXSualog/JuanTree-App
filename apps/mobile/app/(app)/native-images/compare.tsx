import { useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { openTreeScan } from "../../../lib/plantDoctorRoutes";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderTopPadding } from "../../../lib/screenInsets";
import { shadows } from "../../../constants/shadows";
import { getSpeciesById } from "../../../constants/speciesReferenceImages";
import { colors, layout, radii } from "../../../constants/theme";
import {
  persistScanPhoto,
  resolveScanPhotoUri,
  setLastScanPhotoUri,
} from "../../../lib/scanSession";

export default function NativeImagesCompareScreen() {
  const insets = useSafeAreaInsets();
  const topPadding = useHeaderTopPadding();
  const params = useLocalSearchParams<{
    speciesId?: string;
    photoId?: string;
  }>();

  const species = useMemo(
    () => (params.speciesId ? getSpeciesById(params.speciesId) : undefined),
    [params.speciesId],
  );

  const referencePhoto = useMemo(() => {
    if (!species) return undefined;
    if (params.photoId) {
      return species.photos.find((p) => p.id === params.photoId) ?? species.photos[0];
    }
    return species.photos[0];
  }, [species, params.photoId]);

  const [userPhotoUri, setUserPhotoUri] = useState<string | undefined>(() =>
    resolveScanPhotoUri(undefined),
  );
  const [imageError, setImageError] = useState(false);

  async function handlePickPhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (res.canceled || !res.assets[0]?.uri) return;

    const cachedUri = await persistScanPhoto(res.assets[0].uri);
    setLastScanPhotoUri(cachedUri);
    setUserPhotoUri(cachedUri);
    setImageError(false);
  }

  if (!species || !referencePhoto) {
    return (
      <View style={[styles.root, styles.center, { paddingTop: topPadding }]}>
        <Text style={styles.emptyTitle}>Nothing to compare</Text>
        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          onPress={() => router.replace("/(app)/native-images")}
        >
          <Text style={styles.secondaryBtnText}>Browse species</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: topPadding }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Side-by-side Compare</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.speciesLabel}>
          {species.common} · {referencePhoto.caption}
        </Text>

        <View style={styles.compareGrid}>
          <ComparePane
            label="Reference"
            sublabel="Native atlas"
            source={referencePhoto.source}
          />
          <ComparePane
            label="Your photo"
            sublabel={userPhotoUri && !imageError ? "From gallery" : "Not selected"}
            uri={userPhotoUri && !imageError ? userPhotoUri : undefined}
            placeholder="Tap below to upload"
            onError={() => setImageError(true)}
          />
        </View>

        <View style={styles.tipCard}>
          <Ionicons name="bulb-outline" size={16} color={colors.monitoring} />
          <Text style={styles.tipText}>{referencePhoto.idTip}</Text>
        </View>

        <View style={styles.hintCard}>
          <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} />
          <Text style={styles.hintText}>
            Match angle and lighting when comparing. For AI species ID and health
            scoring, run a full Tree Scan on your photo.
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.footerBar, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          onPress={handlePickPhoto}
          accessibilityRole="button"
        >
          <Ionicons name="images-outline" size={18} color={colors.surface} />
          <Text style={styles.primaryBtnText}>
            {userPhotoUri && !imageError ? "Change photo" : "Upload from gallery"}
          </Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          onPress={() => openTreeScan()}
          accessibilityRole="button"
        >
          <Ionicons name="scan-outline" size={16} color={colors.primary} />
          <Text style={styles.secondaryBtnText}>Run Tree Scan</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ComparePane({
  label,
  sublabel,
  source,
  uri,
  placeholder,
  onError,
}: {
  label: string;
  sublabel: string;
  source?: ImageSourcePropType;
  uri?: string;
  placeholder?: string;
  onError?: () => void;
}) {
  return (
    <View style={styles.pane}>
      <View style={styles.paneHeader}>
        <Text style={styles.paneLabel}>{label}</Text>
        <Text style={styles.paneSub}>{sublabel}</Text>
      </View>
      <View style={styles.paneImageWrap}>
        {source ? (
          <Image source={source} style={styles.paneImage} resizeMode="cover" />
        ) : uri ? (
          <Image
            source={{ uri }}
            style={styles.paneImage}
            resizeMode="cover"
            onError={onError}
          />
        ) : (
          <View style={styles.panePlaceholder}>
            <Ionicons name="image-outline" size={28} color={colors.textMuted} />
            {placeholder ? (
              <Text style={styles.placeholderText}>{placeholder}</Text>
            ) : null}
          </View>
        )}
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: layout.screenPaddingX,
    paddingVertical: 10,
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
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
  },
  headerSpacer: {
    width: 38,
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 4,
    gap: layout.cardGap,
  },
  speciesLabel: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 18,
  },
  compareGrid: {
    gap: layout.cardGap,
  },
  pane: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    overflow: "hidden",
    ...shadows.card,
  },
  paneHeader: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 2,
  },
  paneLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  paneSub: {
    fontSize: 11,
    color: colors.textMuted,
  },
  paneImageWrap: {
    height: 220,
    backgroundColor: colors.inputBg,
  },
  paneImage: {
    width: "100%",
    height: "100%",
  },
  panePlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 16,
  },
  placeholderText: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: "center",
  },
  tipCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#FEF9E7",
    borderRadius: radii.input,
    padding: 14,
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    color: colors.text,
    lineHeight: 17,
  },
  hintCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: colors.mintSoft,
    borderRadius: radii.input,
    padding: 12,
  },
  hintText: {
    flex: 1,
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
  },
  footerBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 12,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 10,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 14,
    ...shadows.button,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.surface,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 10,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
