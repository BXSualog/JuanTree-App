import { useRef } from "react";
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { shadows } from "../../constants/shadows";
import { colors, layout, radii } from "../../constants/theme";

const HANDLE_HEIGHT = 56;
const BUTTONS_HEIGHT = 172;
const COLLAPSED_HEIGHT = HANDLE_HEIGHT;
const EXPANDED_HEIGHT = HANDLE_HEIGHT + BUTTONS_HEIGHT;

type InoculationActionToastProps = {
  bottomInset: number;
  onRunScan: () => void;
  onCropIntelligence: () => void;
};

export function InoculationActionToast({
  bottomInset,
  onRunScan,
  onCropIntelligence,
}: InoculationActionToastProps) {
  const heightAnim = useRef(new Animated.Value(COLLAPSED_HEIGHT)).current;
  const dragStart = useRef(COLLAPSED_HEIGHT);

  const hintOpacity = heightAnim.interpolate({
    inputRange: [COLLAPSED_HEIGHT, COLLAPSED_HEIGHT + 24, EXPANDED_HEIGHT],
    outputRange: [1, 0.35, 0],
    extrapolate: "clamp",
  });

  const bodyOpacity = heightAnim.interpolate({
    inputRange: [COLLAPSED_HEIGHT, COLLAPSED_HEIGHT + 20, EXPANDED_HEIGHT],
    outputRange: [0, 0.6, 1],
    extrapolate: "clamp",
  });

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 4,
      onPanResponderGrant: () => {
        heightAnim.stopAnimation((value) => {
          dragStart.current = typeof value === "number" ? value : COLLAPSED_HEIGHT;
        });
      },
      onPanResponderMove: (_, gesture) => {
        const nextHeight = Math.min(
          EXPANDED_HEIGHT,
          Math.max(COLLAPSED_HEIGHT, dragStart.current - gesture.dy),
        );
        heightAnim.setValue(nextHeight);
      },
      onPanResponderRelease: (_, gesture) => {
        heightAnim.stopAnimation((value) => {
          const current = typeof value === "number" ? value : COLLAPSED_HEIGHT;
          const midpoint = (COLLAPSED_HEIGHT + EXPANDED_HEIGHT) / 2;

          if (gesture.vy < -0.35 || gesture.dy < -28) {
            snapTo(EXPANDED_HEIGHT);
            return;
          }

          if (gesture.vy > 0.35 || gesture.dy > 28) {
            snapTo(COLLAPSED_HEIGHT);
            return;
          }

          snapTo(current >= midpoint ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT);
        });
      },
    }),
  ).current;

  function snapTo(height: number) {
    Animated.spring(heightAnim, {
      toValue: height,
      useNativeDriver: false,
      bounciness: 4,
      speed: 18,
    }).start();
  }

  return (
    <Animated.View
      style={[
        styles.toast,
        {
          height: Animated.add(heightAnim, bottomInset),
          paddingBottom: bottomInset,
        },
      ]}
    >
      <View {...panResponder.panHandlers} style={styles.handleZone}>
        <View style={styles.handle} />
        <Animated.View style={[styles.hintRow, { opacity: hintOpacity }]}>
          <Ionicons name="chevron-up" size={14} color={colors.primaryLight} />
          <Text style={styles.hintText}>Swipe up for actions</Text>
          <Ionicons name="chevron-up" size={14} color={colors.primaryLight} />
        </Animated.View>
      </View>

      <Animated.View style={[styles.body, { opacity: bodyOpacity }]}>
        <Pressable
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          onPress={onRunScan}
          accessibilityRole="button"
          accessibilityLabel="Run Tree Scan"
        >
          <View style={styles.primaryIconWrap}>
            <Ionicons name="scan-outline" size={20} color={colors.primary} />
          </View>
          <View style={styles.btnCopy}>
            <Text style={styles.primaryBtnText}>Run Tree Scan</Text>
            <Text style={styles.primaryBtnSub}>Capture new foliage photos</Text>
          </View>
          <Ionicons name="arrow-forward" size={16} color="rgba(255,255,255,0.85)" />
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          onPress={onCropIntelligence}
          accessibilityRole="button"
          accessibilityLabel="Open Crop Intelligence"
        >
          <View style={styles.secondaryIconWrap}>
            <Ionicons name="bar-chart-outline" size={18} color={colors.primaryLight} />
          </View>
          <View style={styles.btnCopy}>
            <Text style={styles.secondaryBtnText}>Crop Intelligence</Text>
            <Text style={styles.secondaryBtnSub}>Species insights & market data</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.sage} />
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

export const INOCULATION_ACTION_TOAST_COLLAPSED_HEIGHT = COLLAPSED_HEIGHT;
export const INOCULATION_ACTION_TOAST_EXPANDED_HEIGHT = EXPANDED_HEIGHT;

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    borderTopWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    ...shadows.card,
  },
  handleZone: {
    height: HANDLE_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.mintSoft,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  handle: {
    width: 48,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.sage,
  },
  hintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  hintText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primaryLight,
    letterSpacing: 0.3,
  },
  body: {
    height: BUTTONS_HEIGHT,
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 8,
  },
  btnCopy: {
    flex: 1,
    gap: 1,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.primary,
    borderRadius: radii.input,
    paddingVertical: 11,
    paddingHorizontal: 12,
    ...shadows.button,
  },
  primaryIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.surface,
  },
  primaryBtnSub: {
    fontSize: 10,
    fontWeight: "500",
    color: "rgba(255,255,255,0.78)",
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.mintSoft,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  secondaryIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.text,
  },
  secondaryBtnSub: {
    fontSize: 10,
    fontWeight: "500",
    color: colors.textMuted,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
});
