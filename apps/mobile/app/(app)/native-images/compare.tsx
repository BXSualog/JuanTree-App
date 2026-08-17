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
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { openTreeScan } from "../../../lib/plantDoctorRoutes";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HubScreenHeader } from "../../../components/HubScreenHeader";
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
      <View style={[styles.root, styles.center]}>
        <LinearGradient
          colors={["#F7FCF8", colors.background, "#ECF7F0"]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.emptyIconWrap}>
          <Ionicons name="swap-horizontal-outline" size={28} color={colors.primary} />
        </View>
        <Text style={styles.emptyTitle}>Nothing to compare</Text>
        <Text style={styles.emptyText}>
          Pick a species from the atlas to compare your field photo side-by-side.
        </Text>
        <Pressable
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          onPress={() => router.replace("/(app)/native-images")}
        >
          <Text style={styles.primaryBtnText}>Browse species</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["#F7FCF8", colors.background, "#ECF7F0"]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      <HubScreenHeader
        icon="swap-horizontal-outline"
        title="Side-by-side Compare"
        subtitle={`${species.common} · ${referencePhoto.caption}`}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.compareGrid}>
          <ComparePane
            label="Reference"
            sublabel="Native atlas"
            source={referencePhoto.source}
            tint="green"
          />
          <ComparePane
            label="Your photo"
            sublabel={userPhotoUri && !imageError ? "From gallery" : "Not selected"}
            uri={userPhotoUri && !imageError ? userPhotoUri : undefined}
            placeholder="Tap below to upload"
            onError={() => setImageError(true)}
            tint="blue"
          />
        </View>

        <LinearGradient
          colors={["#FFFCF5", "#FEF3C7"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.tipCard}
        >
          <View style={styles.tipIconWrap}>
            <Ionicons name="bulb-outline" size={16} color="#B45309" />
          </View>
          <Text style={styles.tipText}>{referencePhoto.idTip}</Text>
        </LinearGradient>

        <LinearGradient
          colors={["#F3FAF6", "#E8F5EC"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hintCard}
        >
          <Ionicons name="information-circle-outline" size={14} color={colors.primary} />
          <Text style={styles.hintText}>
            Match angle and lighting when comparing. For AI species ID and health
            scoring, run a full Tree Scan on your photo.
          </Text>
        </LinearGradient>
      </ScrollView>

      <LinearGradient
        colors={["rgba(238, 248, 241, 0)", colors.background, colors.background]}
        style={[styles.footerFade, { height: insets.bottom + 88 }]}
        pointerEvents="none"
      />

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
  tint,
}: {
  label: string;
  sublabel: string;
  source?: ImageSourcePropType;
  uri?: string;
  placeholder?: string;
  onError?: () => void;
  tint: "green" | "blue";
}) {
  const headerColors =
    tint === "green"
      ? (["#F3FAF6", "#E4F3EA"] as const)
      : (["#F4FAFF", "#E0F2FE"] as const);
  const accent = tint === "green" ? colors.primary : "#0284C7";
  const border =
    tint === "green" ? "rgba(183, 228, 199, 0.55)" : "rgba(186, 230, 253, 0.55)";

  return (
    <View style={[styles.pane, { borderColor: border }]}>
      <LinearGradient
        colors={[...headerColors]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.paneHeader}
      >
        <View style={styles.paneHeaderTop}>
          <View style={[styles.paneDot, { backgroundColor: accent }]} />
          <Text style={[styles.paneLabel, { color: accent }]}>{label}</Text>
        </View>
        <Text style={styles.paneSub}>{sublabel}</Text>
      </LinearGradient>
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
          <LinearGradient
            colors={["#F8FCF9", "#EEF8F1"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.panePlaceholder}
          >
            <View style={[styles.panePlaceholderIcon, { borderColor: border }]}>
              <Ionicons name="image-outline" size={28} color={accent} />
            </View>
            {placeholder ? (
              <Text style={styles.placeholderText}>{placeholder}</Text>
            ) : null}
          </LinearGradient>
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
    gap: 10,
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 14,
    gap: layout.cardGap,
  },
  compareGrid: {
    gap: layout.cardGap,
  },
  pane: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    overflow: "hidden",
    borderWidth: 1,
    ...shadows.card,
  },
  paneHeader: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(45, 106, 79, 0.08)",
  },
  paneHeaderTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  paneDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  paneLabel: {
    fontSize: 13,
    fontWeight: "800",
  },
  paneSub: {
    fontSize: 11,
    color: colors.textMuted,
    marginLeft: 16,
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
    gap: 10,
    padding: 16,
  },
  panePlaceholderIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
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
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.48)",
  },
  tipIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.72)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.42)",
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
    borderRadius: radii.input,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hintText: {
    flex: 1,
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
  },
  footerFade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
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
    backgroundColor: colors.mintSoft,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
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
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
});
