import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  Vibration,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { colors, radii } from "../constants/theme";

interface TreeTagQrScannerViewProps {
  onScan: (data: string) => void;
  onClose: () => void;
}

const SCAN_DEBOUNCE_MS = 2500;
const SCAN_SUCCESS_DELAY_MS = 450;

export function TreeTagQrScannerView({ onScan, onClose }: TreeTagQrScannerViewProps) {
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  const [mountError, setMountError] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [scanSuccess, setScanSuccess] = useState(false);
  const lastScanRef = useRef<{ data: string; at: number } | null>(null);
  const scanLineY = useSharedValue(0);

  const frameSize = Math.min(screenW * 0.74, 300);
  const headerHeight = insets.top + 72;
  const bottomPad = Math.max(insets.bottom, 20);

  useEffect(() => {
    if (permission && !permission.granted) {
      void requestPermission();
    }
  }, [permission, requestPermission]);

  useEffect(() => {
    if (!cameraReady || scanSuccess) return;

    scanLineY.value = 0;
    scanLineY.value = withRepeat(
      withTiming(frameSize - 6, {
        duration: 2400,
        easing: Easing.inOut(Easing.quad),
      }),
      -1,
      true,
    );
  }, [cameraReady, frameSize, scanLineY, scanSuccess]);

  const scanLineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanLineY.value }],
  }));

  function handleBarcodeScanned({ data }: { data: string }) {
    if (!cameraReady || scanSuccess) return;

    const now = Date.now();
    const last = lastScanRef.current;
    if (last && last.data === data && now - last.at < SCAN_DEBOUNCE_MS) return;

    lastScanRef.current = { data, at: now };
    setScanSuccess(true);
    if (Platform.OS !== "web") {
      Vibration.vibrate(40);
    }

    setTimeout(() => onScan(data), SCAN_SUCCESS_DELAY_MS);
  }

  if (!permission) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.centered, styles.permissionScreen, { paddingTop: insets.top }]}>
        <Pressable onPress={onClose} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.permissionBody}>
          <View style={styles.permissionIcon}>
            <Ionicons name="camera-outline" size={38} color={colors.primary} />
          </View>
          <Text style={styles.permissionTitle}>Camera access needed</Text>
          <Text style={styles.permissionText}>
            JuanTreePH needs your camera to read QR codes on physical tree tags in the field.
          </Text>
          <Pressable style={styles.permissionBtn} onPress={() => requestPermission()}>
            <Ionicons name="camera" size={18} color={colors.surface} />
            <Text style={styles.permissionBtnText}>Allow camera</Text>
          </Pressable>
          <Pressable style={styles.permissionSecondaryBtn} onPress={onClose}>
            <Text style={styles.permissionSecondaryText}>Not now</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (mountError) {
    return (
      <View style={[styles.centered, styles.permissionScreen, { paddingTop: insets.top }]}>
        <Pressable onPress={onClose} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.permissionBody}>
          <View style={[styles.permissionIcon, styles.permissionIconError]}>
            <Ionicons name="warning-outline" size={38} color={colors.atRisk} />
          </View>
          <Text style={styles.permissionTitle}>Camera unavailable</Text>
          <Text style={styles.permissionText}>{mountError}</Text>
          <Pressable style={styles.permissionSecondaryBtn} onPress={onClose}>
            <Text style={styles.permissionSecondaryText}>Go back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        active
        enableTorch={torchOn}
        onCameraReady={() => {
          setCameraReady(true);
          setMountError(null);
        }}
        onMountError={({ message }) =>
          setMountError(message || "Could not start the camera preview.")
        }
        onBarcodeScanned={cameraReady && !scanSuccess ? handleBarcodeScanned : undefined}
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
      />

      <LinearGradient
        colors={["rgba(0,0,0,0.72)", "rgba(0,0,0,0.2)", "transparent"]}
        style={styles.headerGradient}
        pointerEvents="none"
      />

      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={onClose}
          style={({ pressed }) => [styles.headerBtn, pressed && styles.headerBtnPressed]}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close scanner"
        >
          <Ionicons name="close" size={22} color={colors.surface} />
        </Pressable>
        <View style={styles.headerTextBlock}>
          <Text style={styles.headerTitle}>Scan tree tag</Text>
          <Text style={styles.headerSubtitle}>Point at the QR on the tag</Text>
        </View>
        <Pressable
          onPress={() => setTorchOn((prev) => !prev)}
          style={({ pressed }) => [
            styles.headerBtn,
            torchOn && styles.headerBtnActive,
            pressed && styles.headerBtnPressed,
          ]}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={torchOn ? "Turn flashlight off" : "Turn flashlight on"}
        >
          <Ionicons name={torchOn ? "flashlight" : "flashlight-outline"} size={20} color={colors.surface} />
        </Pressable>
      </View>

      <View
        style={[styles.overlay, { paddingTop: headerHeight, paddingBottom: bottomPad + 88 }]}
        pointerEvents="none"
      >
        <View style={styles.dimTop} />
        <View style={[styles.frameRow, { height: frameSize }]}>
          <View style={styles.dimSide} />
          <View style={[styles.frame, { width: frameSize, height: frameSize }]}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />

            {cameraReady && !scanSuccess ? (
              <Animated.View style={[styles.scanLine, scanLineStyle]} />
            ) : null}

            {!cameraReady ? (
              <View style={styles.frameLoading}>
                <ActivityIndicator color={colors.sage} size="small" />
              </View>
            ) : null}

            {scanSuccess ? (
              <View style={styles.frameSuccess}>
                <View style={styles.frameSuccessBadge}>
                  <Ionicons name="checkmark-circle" size={42} color={colors.healthy} />
                </View>
              </View>
            ) : null}
          </View>
          <View style={styles.dimSide} />
        </View>

        <View style={styles.hintBlock}>
          <Text style={styles.frameHint}>
            {scanSuccess
              ? "Tag found — opening tree details…"
              : cameraReady
                ? "Hold steady and fit the QR inside the frame"
                : "Starting camera…"}
          </Text>
          {cameraReady && !scanSuccess ? (
            <View style={styles.tipRow}>
              <View style={styles.tipPill}>
                <Ionicons name="resize-outline" size={13} color={colors.sage} />
                <Text style={styles.tipText}>6–12 in away</Text>
              </View>
              <View style={styles.tipPill}>
                <Ionicons name="pricetag-outline" size={13} color={colors.sage} />
                <Text style={styles.tipText}>JT-0001 tags</Text>
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.dimBottom} />
      </View>

      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.75)"]}
        style={[styles.footerGradient, { paddingBottom: bottomPad }]}
        pointerEvents="box-none"
      >
        <View style={styles.footerCard} pointerEvents="none">
          <View style={styles.footerStep}>
            <View style={styles.footerStepIcon}>
              <Text style={styles.footerStepNumber}>1</Text>
            </View>
            <Text style={styles.footerStepText}>Find the QR sticker on the tree tag</Text>
          </View>
          <View style={styles.footerDivider} />
          <View style={styles.footerStep}>
            <View style={styles.footerStepIcon}>
              <Text style={styles.footerStepNumber}>2</Text>
            </View>
            <Text style={styles.footerStepText}>Center it in the frame — scan happens automatically</Text>
          </View>
        </View>

        {cameraReady ? (
          <View style={styles.readyPill} pointerEvents="none">
            <View style={styles.readyDot} />
            <Text style={styles.readyText}>Scanner ready</Text>
          </View>
        ) : null}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#000",
  },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  permissionScreen: {
    justifyContent: "flex-start",
    paddingHorizontal: 24,
  },
  backBtn: {
    alignSelf: "flex-start",
    marginBottom: 12,
  },
  permissionBody: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingBottom: 48,
  },
  permissionIcon: {
    width: 84,
    height: 84,
    borderRadius: 28,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  permissionIconError: {
    backgroundColor: "#FDECEC",
  },
  permissionTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  permissionText: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 21,
    maxWidth: 300,
  },
  permissionBtn: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.input,
    paddingHorizontal: 22,
    paddingVertical: 14,
  },
  permissionBtnText: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.surface,
  },
  permissionSecondaryBtn: {
    marginTop: 4,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  permissionSecondaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.textMuted,
  },
  headerGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 140,
    zIndex: 1,
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    zIndex: 2,
    gap: 10,
  },
  headerBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerBtnActive: {
    backgroundColor: "rgba(45, 106, 79, 0.85)",
    borderColor: "rgba(255,255,255,0.25)",
  },
  headerBtnPressed: {
    opacity: 0.82,
  },
  headerTextBlock: {
    flex: 1,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.surface,
  },
  headerSubtitle: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.75)",
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "column",
  },
  dimTop: {
    flex: 0.5,
    backgroundColor: "rgba(0,0,0,0.58)",
  },
  frameRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  dimSide: {
    flex: 1,
    alignSelf: "stretch",
    backgroundColor: "rgba(0,0,0,0.58)",
  },
  dimBottom: {
    flex: 0.5,
    backgroundColor: "rgba(0,0,0,0.58)",
  },
  frame: {
    position: "relative",
    borderRadius: 4,
    overflow: "hidden",
  },
  corner: {
    position: "absolute",
    width: 36,
    height: 36,
    borderColor: colors.sage,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 12,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 12,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 12,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 12,
  },
  scanLine: {
    position: "absolute",
    left: 8,
    right: 8,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.sage,
    shadowColor: colors.sage,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
  },
  frameLoading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  frameSuccess: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(27, 67, 50, 0.55)",
  },
  frameSuccessBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
  },
  hintBlock: {
    marginTop: 18,
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 24,
  },
  frameHint: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.surface,
    textAlign: "center",
    lineHeight: 21,
  },
  tipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  tipPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: radii.button,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  tipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.9)",
  },
  footerGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 48,
    gap: 12,
    zIndex: 2,
  },
  footerCard: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: radii.input,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  footerStep: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  footerStepIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(45, 106, 79, 0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  footerStepNumber: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.surface,
  },
  footerStepText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255,255,255,0.92)",
    lineHeight: 18,
  },
  footerDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  readyPill: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(27, 67, 50, 0.75)",
    borderRadius: radii.button,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  readyDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.healthy,
  },
  readyText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.surface,
  },
});
