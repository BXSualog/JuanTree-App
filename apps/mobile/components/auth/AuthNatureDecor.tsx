import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

type NatureIcon = keyof typeof Ionicons.glyphMap;

interface FloatingAccentProps {
  icon: NatureIcon;
  color: string;
  size: number;
  top: number;
  left?: number;
  right?: number;
  delay?: number;
  driftX?: number;
  driftY?: number;
}

function FloatingAccent({
  icon,
  color,
  size,
  top,
  left,
  right,
  delay = 0,
  driftX = 10,
  driftY = 8,
}: FloatingAccentProps) {
  const shiftX = useSharedValue(0);
  const shiftY = useSharedValue(0);
  const spin = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    shiftX.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(driftX, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
          withTiming(-driftX, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
    shiftY.value = withDelay(
      delay + 200,
      withRepeat(
        withSequence(
          withTiming(-driftY, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
          withTiming(driftY, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
    spin.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(12, { duration: 4000, easing: Easing.inOut(Easing.sin) }),
          withTiming(-12, { duration: 4000, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
    pulse.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1.12, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.92, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
  }, [delay, driftX, driftY, pulse, shiftX, shiftY, spin]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: shiftX.value },
      { translateY: shiftY.value },
      { rotate: `${spin.value}deg` },
      { scale: pulse.value },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.accent,
        style,
        {
          top,
          left,
          right,
          width: size + 20,
          height: size + 20,
          borderRadius: (size + 20) / 2,
          backgroundColor: `${color}22`,
        },
      ]}
      pointerEvents="none"
    >
      <Ionicons name={icon} size={size} color={color} />
    </Animated.View>
  );
}

function ColorBlob({
  color,
  size,
  top,
  left,
  right,
  delay = 0,
}: {
  color: string;
  size: number;
  top: number;
  left?: number;
  right?: number;
  delay?: number;
}) {
  const drift = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    drift.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(16, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
          withTiming(-16, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
    scale.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1.08, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.94, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
  }, [delay, drift, scale]);

  const blobStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: drift.value }, { scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        styles.blob,
        blobStyle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          top,
          left,
          right,
        },
      ]}
      pointerEvents="none"
    />
  );
}

export function AuthNatureDecor() {
  return (
    <View style={styles.layer} pointerEvents="none">
      <ColorBlob color="rgba(149, 213, 178, 0.45)" size={140} top={40} right={-40} delay={0} />
      <ColorBlob color="rgba(116, 198, 157, 0.35)" size={100} top={SCREEN_HEIGHT * 0.35} left={-30} delay={400} />
      <ColorBlob color="rgba(244, 226, 133, 0.28)" size={80} top={SCREEN_HEIGHT * 0.55} right={20} delay={800} />
      <ColorBlob color="rgba(168, 218, 220, 0.3)" size={110} top={SCREEN_HEIGHT * 0.68} left={SCREEN_WIDTH * 0.55} delay={200} />

      <FloatingAccent icon="leaf" color="#40916C" size={18} top={80} right={28} delay={0} />
      <FloatingAccent icon="flower-outline" color="#E9A8B4" size={16} top={160} left={24} delay={300} driftX={8} driftY={6} />
      <FloatingAccent icon="water-outline" color="#74C69D" size={15} top={SCREEN_HEIGHT * 0.42} right={36} delay={600} />
      <FloatingAccent icon="sunny" color="#E9C46A" size={17} top={SCREEN_HEIGHT * 0.58} left={32} delay={900} driftX={6} driftY={10} />
      <FloatingAccent icon="leaf-outline" color="#52B788" size={14} top={SCREEN_HEIGHT * 0.72} right={48} delay={500} />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  blob: {
    position: "absolute",
  },
  accent: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
});
