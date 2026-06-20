import { useEffect } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";

const SPLASH_BG = "#EEF8F1";
const HOLD_MS = 900;
const FADE_IN_MS = 280;
const FADE_OUT_MS = 420;

interface SplashTransitionViewProps {
  onComplete: () => void;
}

export function SplashTransitionView({ onComplete }: SplashTransitionViewProps) {
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.96);

  useEffect(() => {
    opacity.value = withSequence(
      withTiming(1, { duration: FADE_IN_MS, easing: Easing.out(Easing.cubic) }),
      withDelay(
        HOLD_MS,
        withTiming(0, { duration: FADE_OUT_MS, easing: Easing.in(Easing.cubic) }, (finished) => {
          if (finished) {
            runOnJS(onComplete)();
          }
        }),
      ),
    );
    scale.value = withSequence(
      withTiming(1, { duration: FADE_IN_MS + HOLD_MS, easing: Easing.out(Easing.cubic) }),
      withTiming(1.03, { duration: FADE_OUT_MS, easing: Easing.inOut(Easing.quad) }),
    );
  }, [onComplete, opacity, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.content, animatedStyle]}>
        <Image source={require("../../assets/splash.png")} style={styles.image} resizeMode="contain" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPLASH_BG,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: "100%",
    height: "100%",
  },
});
