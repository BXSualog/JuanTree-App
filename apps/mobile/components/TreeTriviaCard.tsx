import { useEffect, useLayoutEffect, useRef } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import type { TreeTriviaFact } from "../constants/plantDoctorTrivia";
import { shadows } from "../constants/shadows";
import { colors, radii } from "../constants/theme";

type TreeTriviaCardProps = {
  fact: TreeTriviaFact;
  onShuffle: () => void;
};

const TRANSITION_MS = 320;

export function TreeTriviaCard({ fact, onShuffle }: TreeTriviaCardProps) {
  const opacity = useSharedValue(1);
  const translateY = useSharedValue(0);
  const isFirstRender = useRef(true);

  const orbPulse = useSharedValue(0);
  const orbDrift = useSharedValue(0);
  const leafFloat = useSharedValue(0);
  const glowPulse = useSharedValue(0);

  useEffect(() => {
    orbPulse.value = withRepeat(
      withTiming(1, { duration: 3400, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    orbDrift.value = withRepeat(
      withTiming(1, { duration: 5200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    leafFloat.value = withRepeat(
      withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    glowPulse.value = withRepeat(
      withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [glowPulse, leafFloat, orbDrift, orbPulse]);

  useLayoutEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    opacity.value = 0;
    translateY.value = 10;
    opacity.value = withTiming(1, {
      duration: TRANSITION_MS,
      easing: Easing.out(Easing.cubic),
    });
    translateY.value = withTiming(0, {
      duration: TRANSITION_MS,
      easing: Easing.out(Easing.cubic),
    });
  }, [fact.id, opacity, translateY]);

  const contentStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const orbPrimaryStyle = useAnimatedStyle(() => ({
    opacity: 0.1 + orbPulse.value * 0.14,
    transform: [
      { scale: 0.9 + orbPulse.value * 0.18 },
      { translateX: orbDrift.value * 8 - 4 },
      { translateY: orbDrift.value * 6 - 3 },
    ],
  }));

  const orbSecondaryStyle = useAnimatedStyle(() => ({
    opacity: 0.06 + (1 - orbPulse.value) * 0.1,
    transform: [
      { scale: 0.88 + (1 - orbPulse.value) * 0.14 },
      { translateX: (1 - orbDrift.value) * 6 - 3 },
      { translateY: (1 - orbDrift.value) * 5 - 2 },
    ],
  }));

  const leafStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (leafFloat.value - 0.5) * 5 }],
  }));

  const cardGlowStyle = useAnimatedStyle(() => ({
    opacity: 0.35 + glowPulse.value * 0.25,
    transform: [{ scale: 0.98 + glowPulse.value * 0.04 }],
  }));

  return (
    <View style={styles.cardOuter}>
      <LinearGradient
        colors={["#F2FAF5", "#E8F5EC", "#EEF8F1"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        <View style={styles.decor} pointerEvents="none">
          <Animated.View style={[styles.orbMint, orbPrimaryStyle]} />
          <Animated.View style={[styles.orbSage, orbSecondaryStyle]} />
          <Animated.View style={[styles.cardGlow, cardGlowStyle]} />
        </View>

        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Animated.View style={[styles.iconCircle, leafStyle]}>
              <Ionicons name="leaf-outline" size={18} color={colors.primary} />
            </Animated.View>
            <View style={styles.headerText}>
              <Text style={styles.title}>Tree trivia</Text>
              <Text style={styles.subtitle}>Did you know?</Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [styles.shuffleBtn, pressed && styles.pressed]}
            onPress={onShuffle}
            accessibilityRole="button"
            accessibilityLabel="Show another tree trivia fact"
            hitSlop={8}
          >
            <Ionicons name="refresh-outline" size={16} color={colors.primaryLight} />
          </Pressable>
        </View>

        <View style={styles.divider} />

        <Animated.View style={[styles.content, contentStyle]}>
          {fact.species ? (
            <View style={styles.speciesRow}>
              <View style={styles.speciesPill}>
                <Ionicons name="flower-outline" size={11} color={colors.primaryLight} />
                <Text style={styles.speciesText}>{fact.species}</Text>
              </View>
            </View>
          ) : null}

          <Text style={styles.factText}>{fact.fact}</Text>

          <Pressable
            style={({ pressed }) => [styles.sourceBtn, pressed && styles.pressed]}
            onPress={() => Linking.openURL(fact.sourceUrl).catch(() => {})}
            accessibilityRole="link"
            accessibilityLabel={`Read source on ${fact.sourceLabel}`}
          >
            <View style={styles.sourceIconWrap}>
              <Ionicons name="document-text-outline" size={14} color={colors.primary} />
            </View>
            <View style={styles.sourceBody}>
              <Text style={styles.sourceLabel}>Source</Text>
              <Text style={styles.sourceText} numberOfLines={1}>
                {fact.sourceLabel}
              </Text>
            </View>
            <Ionicons name="open-outline" size={15} color={colors.primaryLight} />
          </Pressable>
        </Animated.View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  cardOuter: {
    borderRadius: radii.input,
    ...shadows.badge,
  },
  card: {
    borderRadius: radii.input,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.55)",
    overflow: "hidden",
  },
  decor: {
    ...StyleSheet.absoluteFillObject,
  },
  orbMint: {
    position: "absolute",
    width: 88,
    height: 88,
    borderRadius: 999,
    top: -28,
    right: -20,
    backgroundColor: "rgba(149, 213, 178, 0.55)",
  },
  orbSage: {
    position: "absolute",
    width: 64,
    height: 64,
    borderRadius: 999,
    bottom: -18,
    left: -12,
    backgroundColor: "rgba(82, 183, 136, 0.45)",
  },
  cardGlow: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    bottom: 12,
    borderRadius: 12,
    backgroundColor: "rgba(216, 243, 220, 0.35)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    zIndex: 1,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
  },
  shuffleBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.6)",
    zIndex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(183, 228, 199, 0.45)",
  },
  content: {
    gap: 12,
    zIndex: 1,
  },
  speciesRow: {
    flexDirection: "row",
  },
  speciesPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "rgba(255, 255, 255, 0.62)",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.5)",
  },
  speciesText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primary,
  },
  factText: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.text,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  sourceBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.68)",
    borderWidth: 1,
    borderColor: "rgba(183, 228, 199, 0.5)",
  },
  sourceIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  sourceBody: {
    flex: 1,
    gap: 1,
  },
  sourceLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  sourceText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  pressed: {
    opacity: 0.75,
  },
});
