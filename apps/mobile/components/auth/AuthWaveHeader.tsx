import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect } from "react";
import { Dimensions, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { authTheme } from "./authTheme";

const SCREEN_WIDTH = Dimensions.get("window").width;
const WAVE_SIZE = 72;
const WAVE_OVERLAP = 18;
const WAVE_COUNT = Math.ceil(SCREEN_WIDTH / (WAVE_SIZE - WAVE_OVERLAP)) + 2;

interface AuthWaveHeaderProps {
  bodyColor?: string;
  topInset?: number;
}

function FloatingHeaderIcon({
  icon,
  color,
  top,
  left,
  right,
  delay,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  top: number;
  left?: number;
  right?: number;
  delay: number;
}) {
  const drift = useSharedValue(0);
  const fade = useSharedValue(0.7);

  useEffect(() => {
    drift.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(8, { duration: 2600, easing: Easing.inOut(Easing.sin) }),
          withTiming(-8, { duration: 2600, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
    fade.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 2000 }),
          withTiming(0.55, { duration: 2000 }),
        ),
        -1,
        true,
      ),
    );
  }, [delay, drift, fade]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: drift.value }],
    opacity: fade.value,
  }));

  return (
    <Animated.View style={[styles.headerIcon, iconStyle, { top, left, right }]} pointerEvents="none">
      <Ionicons name={icon} size={16} color={color} />
    </Animated.View>
  );
}

function WaveBump({ index, bodyColor }: { index: number; bodyColor: string }) {
  const bob = useSharedValue(0);

  useEffect(() => {
    bob.value = withDelay(
      index * 100,
      withRepeat(
        withSequence(
          withTiming(-5, { duration: 1400 + index * 70, easing: Easing.inOut(Easing.sin) }),
          withTiming(3, { duration: 1400 + index * 70, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
  }, [bob, index]);

  const bumpStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bob.value }],
  }));

  const tint = index % 3 === 0 ? bodyColor : index % 3 === 1 ? "#F0FAF4" : "#EEF8F1";

  return (
    <Animated.View
      style={[
        styles.wave,
        bumpStyle,
        {
          width: WAVE_SIZE,
          height: WAVE_SIZE,
          borderRadius: WAVE_SIZE / 2,
          marginLeft: index === 0 ? 0 : -WAVE_OVERLAP,
          backgroundColor: tint,
        },
      ]}
      pointerEvents="none"
    />
  );
}

export function AuthWaveHeader({ bodyColor = authTheme.bodyBase, topInset = 0 }: AuthWaveHeaderProps) {
  const waveDrift = useSharedValue(0);
  const logoScale = useSharedValue(1);
  const logoSway = useSharedValue(0);
  const glowShift = useSharedValue(0);
  const warmGlow = useSharedValue(0);

  useEffect(() => {
    waveDrift.value = withRepeat(
      withSequence(
        withTiming(-14, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
        withTiming(14, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );

    logoScale.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );

    logoSway.value = withRepeat(
      withSequence(
        withTiming(-8, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
        withTiming(8, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );

    glowShift.value = withRepeat(
      withSequence(
        withTiming(18, { duration: 4200, easing: Easing.inOut(Easing.quad) }),
        withTiming(-18, { duration: 4200, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      true,
    );

    warmGlow.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.6, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
  }, [glowShift, logoScale, logoSway, warmGlow, waveDrift]);

  const waveRowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: waveDrift.value }],
  }));

  const logoBadgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
  }));

  const leafStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${logoSway.value}deg` }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: glowShift.value }, { translateY: glowShift.value * 0.35 }],
    opacity: 0.4 + Math.abs(glowShift.value) * 0.01,
  }));

  const warmGlowStyle = useAnimatedStyle(() => ({
    opacity: warmGlow.value,
  }));

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <LinearGradient
        colors={[...authTheme.headerGradient]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradient, { paddingTop: topInset + 16 }]}
      >
        <Animated.View style={[styles.glowOrb, glowStyle]} pointerEvents="none" />
        <Animated.View style={[styles.glowOrbWarm, warmGlowStyle]} pointerEvents="none" />
        <View style={styles.glowOrbCool} pointerEvents="none" />

        <FloatingHeaderIcon icon="leaf-outline" color="rgba(255,255,255,0.7)" top={topInset + 28} left={24} delay={0} />
        <FloatingHeaderIcon icon="flower-outline" color="rgba(255,220,200,0.85)" top={topInset + 52} right={32} delay={400} />
        <FloatingHeaderIcon icon="water-outline" color="rgba(200,240,230,0.8)" top={topInset + 90} right={18} delay={800} />

        <View style={styles.logoWrap}>
          <View style={styles.logoRing}>
            <Animated.View style={[styles.logoBadge, logoBadgeStyle]}>
              <Animated.View style={leafStyle}>
                <Ionicons name="leaf" size={32} color="#2D6A4F" />
              </Animated.View>
            </Animated.View>
          </View>
          <Text style={styles.brand}>AquillarAi</Text>
          <Text style={styles.tagline}>Philippine tree stewardship</Text>
        </View>
      </LinearGradient>

      <Animated.View style={[styles.waveRow, waveRowStyle]} pointerEvents="none">
        {Array.from({ length: WAVE_COUNT }).map((_, index) => (
          <WaveBump key={index} index={index} bodyColor={bodyColor} />
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    overflow: "hidden",
  },
  gradient: {
    minHeight: 232,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 44,
    overflow: "hidden",
  },
  glowOrb: {
    position: "absolute",
    top: 16,
    right: -24,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
  },
  glowOrbWarm: {
    position: "absolute",
    top: 40,
    left: -20,
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: authTheme.headerGlowWarm,
  },
  glowOrbCool: {
    position: "absolute",
    bottom: 36,
    right: 40,
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: authTheme.headerGlowCool,
  },
  headerIcon: {
    position: "absolute",
  },
  logoWrap: {
    alignItems: "center",
  },
  logoRing: {
    padding: 4,
    borderRadius: 40,
    backgroundColor: "rgba(149, 213, 178, 0.45)",
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    marginTop: 12,
    fontSize: 25,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 0.8,
  },
  tagline: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.82)",
    letterSpacing: 0.4,
  },
  waveRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    marginTop: -38,
    width: SCREEN_WIDTH + 40,
    marginLeft: -20,
  },
  wave: {},
});
