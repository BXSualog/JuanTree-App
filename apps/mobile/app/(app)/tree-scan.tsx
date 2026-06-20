import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderTopPadding } from "../../lib/screenInsets";
import {
  CameraView,
  type CameraType,
  type FlashMode,
  useCameraPermissions,
} from "expo-camera";
import { colors, radii } from "../../constants/theme";
import { FieldObservationPanel } from "../../components/FieldObservationPanel";
import {
  isLowConfidenceSpecies,
  isNotATreeError,
} from "../../lib/ai";
import { emptyFieldObservations, hasFieldObservations } from "../../lib/fieldObservations";
import { gateFailureMessage, runOnDeviceGate } from "../../lib/onDeviceGate";
import { runPlantDoctorAnalysis } from "../../lib/plantDoctorAnalyze";
import { persistScanPhoto, setLastScanPhotoUri } from "../../lib/scanSession";
import {
  cropPhotoToReticle,
  SCAN_RETICLE_CORNER_INSET,
  type ScanReticleRect,
} from "../../lib/scanCrop";

const ANALYZING_STEPS = [
  "Reading leaf signature…",
  "Detecting Aquilaria species…",
  "Estimating dimensions…",
  "Assessing tree health…",
  "Scanning for diseases…",
];

type CaptureStep = "foliage" | "bark";

export default function TreeScanScreen() {
  const params = useLocalSearchParams<{ twoStep?: string; treeId?: string; treeTag?: string }>();
  const twoStepMode = params.twoStep !== "0";

  const insets = useSafeAreaInsets();
  const topPadding = useHeaderTopPadding();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const reticleRef = useRef<View>(null);

  const reticleLayout = useMemo(() => {
    const width = Math.min(screenW * 0.82, 320);
    const height = Math.min(screenH * 0.52, 460);
    const side = (screenW - width) / 2;
    const headerZone = topPadding + 62;
    const bottomZone = insets.bottom + 150;
    const availableH = screenH - headerZone - bottomZone;
    const top = headerZone + Math.max(0, (availableH - height) / 2);
    const bottom = Math.max(0, screenH - top - height);

    return {
      width,
      height,
      top,
      bottom,
      side,
      scanLineTravel: height - SCAN_RETICLE_CORNER_INSET * 2,
    };
  }, [screenW, screenH, topPadding, insets.bottom]);

  const [facing, setFacing] = useState<CameraType>("back");
  const [flash, setFlash] = useState<FlashMode>("off");
  const [cameraReady, setCameraReady] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notATree, setNotATree] = useState(false);
  const [captureStep, setCaptureStep] = useState<CaptureStep>("foliage");
  const [foliageUri, setFoliageUri] = useState<string | null>(null);
  const [fieldObservations, setFieldObservations] = useState(emptyFieldObservations);
  const [fieldNotesOpen, setFieldNotesOpen] = useState(false);

  const scanLine = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLine, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanLine, {
          toValue: 0,
          duration: 2200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scanLine]);

  useEffect(() => {
    if (!analyzing) return;
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    pulseLoop.start();
    const interval = setInterval(() => {
      setStepIndex((i) => (i + 1) % ANALYZING_STEPS.length);
    }, 1100);
    return () => {
      pulseLoop.stop();
      clearInterval(interval);
    };
  }, [analyzing, pulse]);

  async function runAnalysis(foliage: string, bark?: string) {
    setError(null);
    setNotATree(false);
    setAnalyzing(true);
    setStepIndex(0);
    try {
      const cachedFoliage = await persistScanPhoto(foliage);
      const cachedBark = bark ? await persistScanPhoto(bark) : undefined;
      const scanMeta = {
        treeId: typeof params.treeId === "string" ? params.treeId : undefined,
        treeTag: typeof params.treeTag === "string" ? params.treeTag : undefined,
      };
      const outcome = await runPlantDoctorAnalysis({
        foliageUri: cachedFoliage,
        barkUri: cachedBark,
        ...scanMeta,
        fieldObservations: hasFieldObservations(fieldObservations)
          ? fieldObservations
          : undefined,
      });

      if (!outcome.ok) {
        setAnalyzing(false);
        if (outcome.offline) {
          setError(outcome.message);
          return;
        }
        if (isNotATreeError(outcome.error)) {
          setNotATree(true);
          setError(
            `${(outcome.error as Error).message} Center the trunk and canopy in the frame, or move closer to the foliage.`,
          );
        } else {
          setError(
            outcome.error instanceof Error
              ? outcome.error.message
              : "Could not analyze the image. Check that the AI service is running.",
          );
        }
        return;
      }

      const result = outcome.result;
      setLastScanPhotoUri(cachedFoliage);

      if (twoStepMode && isLowConfidenceSpecies(result) && !cachedBark) {
        setAnalyzing(false);
        setFoliageUri(cachedFoliage);
        setCaptureStep("bark");
        setError(
          "Species confidence is low. Capture a bark/trunk photo to improve Aquilaria identification.",
        );
        return;
      }

      router.replace({
        pathname: "/(app)/scan-result",
        params: {
          result: JSON.stringify(result),
          source: "camera",
          retake: isLowConfidenceSpecies(result) ? "1" : "0",
          treeId: scanMeta.treeId,
          treeTag: scanMeta.treeTag,
        },
      });
    } catch (e) {
      setAnalyzing(false);
      if (isNotATreeError(e)) {
        setNotATree(true);
        setError(
          `${e.message} Center the trunk and canopy in the frame, or move closer to the foliage.`,
        );
      } else {
        setError(
          e instanceof Error
            ? e.message
            : "Could not analyze the image. Check that the AI service is running.",
        );
      }
    }
  }

  function measureReticleInWindow(): Promise<ScanReticleRect> {
    return new Promise((resolve, reject) => {
      const fallback: ScanReticleRect = {
        top: reticleLayout.top,
        side: reticleLayout.side,
        width: reticleLayout.width,
        height: reticleLayout.height,
        inset: SCAN_RETICLE_CORNER_INSET,
      };

      if (!reticleRef.current) {
        resolve(fallback);
        return;
      }

      reticleRef.current.measureInWindow((x, y, width, height) => {
        if (width <= 0 || height <= 0) {
          reject(new Error("Scan box is not ready yet."));
          return;
        }
        resolve({
          top: y,
          side: x,
          width,
          height,
          inset: SCAN_RETICLE_CORNER_INSET,
        });
      });
    });
  }

  async function cropCaptureToReticle(
    photoUri: string,
    photoWidth?: number,
    photoHeight?: number,
  ): Promise<string> {
    const reticle = await measureReticleInWindow();
    return cropPhotoToReticle(
      photoUri,
      photoWidth,
      photoHeight,
      screenW,
      screenH,
      reticle,
    );
  }

  async function handleCapture() {
    if (!cameraRef.current || !cameraReady || analyzing) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.7,
        skipProcessing: false,
      });
      if (!photo?.uri) return;

      const croppedUri = await cropCaptureToReticle(photo.uri, photo.width, photo.height);

      const gate = await runOnDeviceGate(croppedUri);
      if (!gate.passed) {
        setNotATree(gate.code === "NOT_A_TREE");
        setError(gateFailureMessage(gate));
        return;
      }

      if (captureStep === "bark" && foliageUri) {
        await runAnalysis(foliageUri, croppedUri);
        return;
      }

      if (twoStepMode) {
        setFoliageUri(croppedUri);
        setCaptureStep("bark");
        setError(null);
        return;
      }

      await runAnalysis(croppedUri);
    } catch {
      setError("Failed to capture photo. Please try again.");
    }
  }

  function skipBarkStep() {
    if (foliageUri) {
      void runAnalysis(foliageUri);
    }
  }

  const scanTranslate = scanLine.interpolate({
    inputRange: [0, 1],
    outputRange: [0, reticleLayout.scanLineTravel],
  });
  const pulseScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.18],
  });
  const pulseOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 0.9],
  });

  const stepHint =
    captureStep === "foliage"
      ? "Step 1 — frame leaves and canopy (Aquilaria focus)"
      : "Step 2 — frame trunk/bark for species confirmation";

  if (!permission) {
    return (
      <View style={styles.permissionRoot}>
        <ActivityIndicator color={colors.surface} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.permissionRoot, { paddingTop: topPadding }]}>
        <Pressable
          onPress={() => router.back()}
          style={styles.permBackBtn}
          hitSlop={10}
        >
          <Ionicons name="chevron-back" size={24} color={colors.surface} />
        </Pressable>
        <View style={styles.permContent}>
          <View style={styles.permIconWrap}>
            <Ionicons name="camera-outline" size={40} color={colors.sage} />
          </View>
          <Text style={styles.permTitle}>Camera Access Needed</Text>
          <Text style={styles.permText}>
            Dr Juan uses your camera for Aquilaria-first species and disease scouting.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.permBtn, pressed && styles.pressed]}
            onPress={requestPermission}
          >
            <Ionicons name="camera" size={18} color={colors.surface} />
            <Text style={styles.permBtnText}>Enable Camera</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        flash={flash}
        onCameraReady={() => setCameraReady(true)}
      />

      <View style={styles.scanOverlay} pointerEvents="none">
        <View style={[styles.mask, { height: reticleLayout.top }]} />
        <View style={styles.scanMiddleRow}>
          <View style={[styles.maskSide, { width: reticleLayout.side }]} />
          <View
            ref={reticleRef}
            style={[
              styles.reticle,
              { width: reticleLayout.width, height: reticleLayout.height },
            ]}
          >
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
            <View style={styles.reticleBorder} />
            {!analyzing && (
              <Animated.View
                style={[
                  styles.scanLine,
                  { transform: [{ translateY: scanTranslate }] },
                ]}
              />
            )}
          </View>
          <View style={[styles.maskSide, { width: reticleLayout.side }]} />
        </View>
        <View style={[styles.mask, { height: reticleLayout.bottom }]} />
        {!analyzing && (
          <Text
            style={[
              styles.reticleHint,
              { top: reticleLayout.top + reticleLayout.height + 12 },
            ]}
          >
            {stepHint}
          </Text>
        )}
      </View>

      <View style={[styles.scrimTop, { paddingTop: topPadding }]}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => router.back()}
            style={styles.headerBtn}
            hitSlop={10}
          >
            <Ionicons name="chevron-back" size={22} color={colors.surface} />
          </Pressable>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle}>Dr Juan Scan</Text>
            {typeof params.treeTag === "string" ? (
              <Text style={styles.headerTreeTag}>Tree {params.treeTag}</Text>
            ) : null}
            <View style={styles.headerBadge}>
              <View style={styles.headerBadgeDot} />
              <Text style={styles.headerBadgeText}>
                {captureStep === "foliage" ? "1/2" : "2/2"}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => setFieldNotesOpen(true)}
            style={styles.headerBtn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Add field observations"
          >
            <Ionicons
              name={hasFieldObservations(fieldObservations) ? "clipboard" : "clipboard-outline"}
              size={20}
              color={hasFieldObservations(fieldObservations) ? colors.sage : colors.surface}
            />
          </Pressable>
          <Pressable
            onPress={() => setFlash((f) => (f === "off" ? "on" : "off"))}
            style={styles.headerBtn}
            hitSlop={10}
          >
            <Ionicons
              name={flash === "off" ? "flash-off-outline" : "flash"}
              size={20}
              color={flash === "off" ? colors.surface : colors.sage}
            />
          </Pressable>
        </View>
      </View>

      <View style={[styles.scrimBottom, { paddingBottom: insets.bottom + 20 }]}>
        {error && (
          <View
            style={[
              styles.errorBanner,
              notATree ? styles.errorBannerWarning : styles.errorBannerInfo,
            ]}
          >
            <Ionicons
              name={notATree ? "leaf-outline" : "information-circle-outline"}
              size={15}
              color={notATree ? "#92400E" : "#1E40AF"}
            />
            <View style={styles.errorTextWrap}>
              {notATree && <Text style={styles.errorTitle}>Not a tree</Text>}
              <Text
                style={[styles.errorText, notATree && styles.errorTextWarning]}
              >
                {error}
              </Text>
            </View>
          </View>
        )}

        {captureStep === "bark" && foliageUri && !analyzing ? (
          <Pressable style={styles.skipBtn} onPress={skipBarkStep}>
            <Text style={styles.skipBtnText}>Skip bark photo — analyze now</Text>
          </Pressable>
        ) : null}

        <View style={styles.controlsRow}>
          <View style={styles.sideControlSpacer} />
          <Pressable
            style={({ pressed }) => [
              styles.shutterOuter,
              pressed && !analyzing && styles.shutterPressed,
            ]}
            onPress={handleCapture}
            disabled={!cameraReady || analyzing}
          >
            <View style={styles.shutterInner}>
              <Ionicons name="leaf" size={26} color={colors.primary} />
            </View>
          </Pressable>
          <Pressable
            style={styles.sideControl}
            onPress={() => setFacing((f) => (f === "back" ? "front" : "back"))}
            disabled={analyzing}
          >
            <Ionicons name="camera-reverse-outline" size={24} color={colors.surface} />
            <Text style={styles.sideControlText}>Flip</Text>
          </Pressable>
        </View>
      </View>

      {analyzing && (
        <View style={styles.analyzingOverlay}>
          <Animated.View
            style={[
              styles.analyzingPulse,
              { transform: [{ scale: pulseScale }], opacity: pulseOpacity },
            ]}
          />
          <View style={styles.analyzingCore}>
            <Ionicons name="leaf" size={34} color={colors.surface} />
          </View>
          <Text style={styles.analyzingTitle}>Analyzing Tree</Text>
          <Text style={styles.analyzingStep}>{ANALYZING_STEPS[stepIndex]}</Text>
        </View>
      )}

      <Modal
        visible={fieldNotesOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setFieldNotesOpen(false)}
      >
        <View style={[styles.notesModal, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.notesModalHeader}>
            <Text style={styles.notesModalTitle}>Field observations</Text>
            <Pressable onPress={() => setFieldNotesOpen(false)} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
          </View>
          <FieldObservationPanel
            value={fieldObservations}
            onChange={setFieldObservations}
            disabled={analyzing}
          />
          <Pressable
            style={({ pressed }) => [styles.notesDoneBtn, pressed && { opacity: 0.88 }]}
            onPress={() => setFieldNotesOpen(false)}
          >
            <Text style={styles.notesDoneText}>Done</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  permissionRoot: {
    flex: 1,
    backgroundColor: colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
  },
  permBackBtn: {
    position: "absolute",
    left: 16,
    top: 52,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  permContent: { alignItems: "center", paddingHorizontal: 36, gap: 12 },
  permIconWrap: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "rgba(149,213,178,0.14)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  permTitle: { fontSize: 21, fontWeight: "800", color: colors.surface },
  permText: {
    fontSize: 14,
    color: "rgba(255,255,255,0.65)",
    textAlign: "center",
    lineHeight: 20,
  },
  permBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingHorizontal: 24,
    paddingVertical: 14,
    marginTop: 10,
  },
  permBtnText: { fontSize: 15, fontWeight: "800", color: colors.surface },
  scrimTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingBottom: 14,
    zIndex: 20,
    elevation: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitleWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontSize: 17, fontWeight: "800", color: colors.surface },
  headerTreeTag: { fontSize: 11, fontWeight: "600", color: "rgba(255,255,255,0.72)" },
  headerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(27, 67, 50, 0.72)",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  headerBadgeDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.healthy,
  },
  headerBadgeText: { fontSize: 10, fontWeight: "800", color: colors.surface },
  scanOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 10, elevation: 10 },
  mask: { backgroundColor: "rgba(0,0,0,0.55)" },
  maskSide: { backgroundColor: "rgba(0,0,0,0.55)" },
  scanMiddleRow: { flexDirection: "row", alignItems: "center" },
  reticle: { overflow: "hidden", position: "relative" },
  reticleBorder: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1,
    borderColor: "rgba(149,213,178,0.35)",
    borderRadius: 4,
  },
  corner: {
    position: "absolute",
    width: 32,
    height: 32,
    borderColor: colors.sage,
    zIndex: 2,
  },
  cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 12 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 12 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 12 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 12 },
  scanLine: {
    position: "absolute",
    left: SCAN_RETICLE_CORNER_INSET,
    right: SCAN_RETICLE_CORNER_INSET,
    top: SCAN_RETICLE_CORNER_INSET,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: colors.sage,
    zIndex: 1,
  },
  reticleHint: {
    position: "absolute",
    alignSelf: "center",
    left: 24,
    right: 24,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255,255,255,0.9)",
    backgroundColor: "rgba(0,0,0,0.4)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  scrimBottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
    paddingTop: 18,
    gap: 14,
    zIndex: 20,
    elevation: 20,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginHorizontal: 20,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorBannerWarning: { backgroundColor: "rgba(245,158,11,0.92)" },
  errorBannerInfo: { backgroundColor: "rgba(219,234,254,0.95)" },
  errorTextWrap: { flex: 1, gap: 2 },
  errorTitle: { fontSize: 13, fontWeight: "800", color: "#78350F" },
  errorText: { fontSize: 12, color: "#1E3A8A", lineHeight: 16 },
  errorTextWarning: { color: "#78350F" },
  skipBtn: { alignSelf: "center", paddingVertical: 6 },
  skipBtnText: { fontSize: 13, fontWeight: "700", color: colors.sage },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 24,
  },
  sideControl: { alignItems: "center", gap: 4, width: 64 },
  sideControlSpacer: { width: 64 },
  sideControlText: { fontSize: 11, fontWeight: "600", color: "rgba(255,255,255,0.85)" },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterPressed: { transform: [{ scale: 0.92 }] },
  shutterInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  analyzingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(11,40,28,0.92)",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  analyzingPulse: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(82,183,136,0.25)",
    top: "50%",
    marginTop: -130,
  },
  analyzingCore: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  analyzingTitle: { fontSize: 20, fontWeight: "800", color: colors.surface },
  analyzingStep: { fontSize: 14, color: colors.sage, fontWeight: "600" },
  notesModal: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 16,
    gap: 16,
  },
  notesModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  notesModalTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  notesDoneBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.input,
    paddingVertical: 14,
    alignItems: "center",
  },
  notesDoneText: { fontSize: 15, fontWeight: "800", color: colors.surface },
  pressed: { opacity: 0.85 },
});
