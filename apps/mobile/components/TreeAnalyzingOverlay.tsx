import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radii } from "../constants/theme";

export const TREE_ANALYZING_STEPS = [
  { label: "Validating photo quality", icon: "shield-checkmark-outline" as const },
  { label: "Connecting to Dr Juan AI", icon: "cloud-outline" as const },
  { label: "Running species models", icon: "search-outline" as const },
  { label: "Assessing health & diseases", icon: "medkit-outline" as const },
  { label: "Saving your results", icon: "document-text-outline" as const },
];

type TreeAnalyzingOverlayProps = {
  visible: boolean;
  imageUri?: string | null;
  subtitle?: string;
  /** Real analysis step (0–4). When set, progress follows the AI pipeline. */
  activeStepIndex?: number;
  /** e.g. "Species A1/A2 · Disease · Tree-part models loaded" */
  aiEngineLabel?: string | null;
  /** Use timed step cycling when no activeStepIndex is driven by the caller. */
  autoCycleSteps?: boolean;
};

export function TreeAnalyzingOverlay({
  visible,
  imageUri,
  subtitle = "Dr Juan is analyzing your photo with trained ML models…",
  activeStepIndex = 0,
  aiEngineLabel,
  autoCycleSteps = false,
}: TreeAnalyzingOverlayProps) {
  const pulse = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const [cycledStep, setCycledStep] = useState(0);

  const stepIndex = Math.max(
    0,
    Math.min(activeStepIndex, TREE_ANALYZING_STEPS.length - 1),
  );

  useEffect(() => {
    if (!visible) {
      pulse.setValue(0);
      progress.setValue(0);
      setCycledStep(0);
      return;
    }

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

    let interval: ReturnType<typeof setInterval> | undefined;
    if (autoCycleSteps) {
      interval = setInterval(() => {
        setCycledStep((i) => (i + 1) % TREE_ANALYZING_STEPS.length);
      }, 1200);
    }

    return () => {
      pulseLoop.stop();
      if (interval) clearInterval(interval);
    };
  }, [visible, autoCycleSteps, pulse, progress]);

  useEffect(() => {
    if (!visible) return;
    const current = autoCycleSteps ? cycledStep : stepIndex;
    const target = (current + 1) / TREE_ANALYZING_STEPS.length;
    Animated.timing(progress, {
      toValue: target,
      duration: 350,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [visible, stepIndex, cycledStep, autoCycleSteps, progress]);

  const displayStep = autoCycleSteps ? cycledStep : stepIndex;

  const pulseScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.18],
  });
  const pulseOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 0.9],
  });
  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {}}
    >
      <View style={styles.overlay} accessibilityRole="progressbar" accessibilityLabel="Analyzing tree">
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.backdropImage} resizeMode="cover" />
        ) : null}
        <View style={styles.scrim} />

        <View style={styles.content}>
          <View style={styles.panel}>
            {imageUri ? (
              <View style={styles.previewFrame}>
                <Image source={{ uri: imageUri }} style={styles.previewImage} resizeMode="cover" />
                <View style={styles.previewBadge}>
                  <Ionicons name="images" size={12} color={colors.surface} />
                  <Text style={styles.previewBadgeText}>Analyzing this photo</Text>
                </View>
              </View>
            ) : null}

            <View style={styles.hero}>
              <Animated.View
                style={[
                  styles.pulseRing,
                  { transform: [{ scale: pulseScale }], opacity: pulseOpacity },
                ]}
              />
              <View style={styles.iconCore}>
                <ActivityIndicator color={colors.surface} size="large" />
              </View>
            </View>

            <Text style={styles.title}>Analyzing Tree</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>

            {aiEngineLabel ? (
              <View style={styles.aiBadge}>
                <Ionicons name="hardware-chip-outline" size={14} color={colors.sage} />
                <Text style={styles.aiBadgeText}>{aiEngineLabel}</Text>
              </View>
            ) : null}

            <View style={styles.progressTrack}>
              <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
            </View>
            <Text style={styles.progressLabel}>
              Step {displayStep + 1} of {TREE_ANALYZING_STEPS.length} —{" "}
              {TREE_ANALYZING_STEPS[displayStep]?.label}
            </Text>

            <View style={styles.stepList}>
              {TREE_ANALYZING_STEPS.map((step, i) => {
                const done = i < displayStep;
                const active = i === displayStep;
                return (
                  <View
                    key={step.label}
                    style={[styles.stepRow, active && styles.stepRowActive]}
                  >
                    <View
                      style={[
                        styles.stepIconWrap,
                        done && styles.stepIconDone,
                        active && styles.stepIconActive,
                      ]}
                    >
                      {done ? (
                        <Ionicons name="checkmark" size={14} color={colors.surface} />
                      ) : active ? (
                        <ActivityIndicator color={colors.surface} size={12} />
                      ) : (
                        <Ionicons
                          name={step.icon}
                          size={14}
                          color="rgba(255,255,255,0.45)"
                        />
                      )}
                    </View>
                    <Text
                      style={[
                        styles.stepLabel,
                        done && styles.stepLabelDone,
                        active && styles.stepLabelActive,
                      ]}
                    >
                      {step.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.primaryDark,
  },
  backdropImage: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.12,
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.primaryDark,
    opacity: 0.94,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 32,
  },
  panel: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#143728",
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: "rgba(149,213,178,0.35)",
    paddingHorizontal: 20,
    paddingVertical: 24,
    gap: 0,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 12,
  },
  previewFrame: {
    width: "100%",
    height: 132,
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 18,
    borderWidth: 2,
    borderColor: "rgba(149,213,178,0.5)",
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  previewBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(27, 67, 50, 0.95)",
    borderRadius: radii.button,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  previewBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.surface,
  },
  hero: {
    alignItems: "center",
    justifyContent: "center",
    width: 96,
    height: 96,
    alignSelf: "center",
    marginBottom: 12,
  },
  pulseRing: {
    position: "absolute",
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "rgba(82,183,136,0.35)",
  },
  iconCore: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.25)",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.surface,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: "500",
    color: "rgba(255,255,255,0.78)",
    textAlign: "center",
    lineHeight: 20,
  },
  aiBadge: {
    marginTop: 12,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(27, 67, 50, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(149,213,178,0.35)",
    borderRadius: radii.button,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  aiBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.sage,
  },
  progressTrack: {
    width: "100%",
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.12)",
    marginTop: 18,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: colors.sage,
  },
  progressLabel: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.65)",
    textAlign: "center",
  },
  stepList: {
    width: "100%",
    marginTop: 16,
    gap: 4,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  stepRowActive: {
    backgroundColor: "rgba(45, 106, 79, 0.75)",
  },
  stepIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  stepIconDone: {
    backgroundColor: colors.healthy,
  },
  stepIconActive: {
    backgroundColor: colors.primaryLight,
  },
  stepLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255,255,255,0.4)",
  },
  stepLabelDone: {
    color: "rgba(255,255,255,0.7)",
  },
  stepLabelActive: {
    color: colors.surface,
    fontWeight: "700",
  },
});
