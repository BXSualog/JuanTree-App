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
const BUTTON_ROW = 58;
const SECONDARY_ROW = 52;

type InoculationActionToastProps = {
  bottomInset: number;
  onRunScan: () => void;
  onCropIntelligence: () => void;
  onLogInoculation?: () => void;
};

export function InoculationActionToast({
  bottomInset,
  onRunScan,
  onCropIntelligence,
  onLogInoculation,
}: InoculationActionToastProps) {
  const buttonCount = onLogInoculation ? 3 : 2;
  const buttonsHeight = BUTTON_ROW + SECONDARY_ROW * (buttonCount - 1) + 8 * (buttonCount - 1) + 20;
  const collapsedHeight = HANDLE_HEIGHT;
  const expandedHeight = HANDLE_HEIGHT + buttonsHeight;

  const heightAnim = useRef(new Animated.Value(collapsedHeight)).current;
  const dragStart = useRef(collapsedHeight);

  const hintOpacity = heightAnim.interpolate({
    inputRange: [collapsedHeight, collapsedHeight + 24, expandedHeight],
    outputRange: [1, 0.35, 0],
    extrapolate: "clamp",
  });

  const bodyOpacity = heightAnim.interpolate({
    inputRange: [collapsedHeight, collapsedHeight + 20, expandedHeight],
    outputRange: [0, 0.6, 1],
    extrapolate: "clamp",
  });

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 4,
      onPanResponderGrant: () => {
        heightAnim.stopAnimation((value) => {
          dragStart.current = typeof value === "number" ? value : collapsedHeight;
        });
      },
      onPanResponderMove: (_, gesture) => {
        const nextHeight = Math.min(
          expandedHeight,
          Math.max(collapsedHeight, dragStart.current - gesture.dy),
        );
        heightAnim.setValue(nextHeight);
      },
      onPanResponderRelease: (_, gesture) => {
        heightAnim.stopAnimation((value) => {
          const current = typeof value === "number" ? value : collapsedHeight;
          const midpoint = (collapsedHeight + expandedHeight) / 2;

          if (gesture.vy < -0.35 || gesture.dy < -28) {
            snapTo(expandedHeight);
            return;
          }

          if (gesture.vy > 0.35 || gesture.dy > 28) {
            snapTo(collapsedHeight);
            return;
          }

          snapTo(current >= midpoint ? expandedHeight : collapsedHeight);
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

      <Animated.View style={[styles.body, { height: buttonsHeight, opacity: bodyOpacity }]}>
        {onLogInoculation ? (
          <Pressable
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            onPress={onLogInoculation}
            accessibilityRole="button"
            accessibilityLabel="Log inoculation"
          >
            <View style={styles.primaryIconWrap}>
              <Ionicons name="create-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.btnCopy}>
              <Text style={styles.primaryBtnText}>Log inoculation</Text>
              <Text style={styles.primaryBtnSub}>POST to plantation record</Text>
            </View>
            <Ionicons name="arrow-forward" size={16} color="rgba(255,255,255,0.85)" />
          </Pressable>
        ) : (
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
        )}

        {onLogInoculation ? (
          <Pressable
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            onPress={onRunScan}
            accessibilityRole="button"
            accessibilityLabel="Run Tree Scan"
          >
            <View style={styles.secondaryIconWrap}>
              <Ionicons name="scan-outline" size={18} color={colors.primaryLight} />
            </View>
            <View style={styles.btnCopy}>
              <Text style={styles.secondaryBtnText}>Run Tree Scan</Text>
              <Text style={styles.secondaryBtnSub}>Capture new foliage photos</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.sage} />
          </Pressable>
        ) : null}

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

export const INOCULATION_ACTION_TOAST_COLLAPSED_HEIGHT = HANDLE_HEIGHT;
export const INOCULATION_ACTION_TOAST_EXPANDED_HEIGHT = HANDLE_HEIGHT + BUTTON_ROW + SECONDARY_ROW * 2 + 36;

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
