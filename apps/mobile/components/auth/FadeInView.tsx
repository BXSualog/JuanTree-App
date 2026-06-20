import { type ReactNode } from "react";
import Animated, { FadeIn, FadeInDown, ZoomIn, ZoomOut } from "react-native-reanimated";

type FadeVariant = "fade" | "fadeDown" | "zoom";

interface FadeInViewProps {
  children: ReactNode;
  delay?: number;
  variant?: FadeVariant;
  exiting?: boolean;
}

export function FadeInView({ children, delay = 0, variant = "fadeDown", exiting = false }: FadeInViewProps) {
  const entering =
    variant === "zoom"
      ? ZoomIn.delay(delay).duration(480).springify().damping(16).stiffness(120)
      : variant === "fade"
        ? FadeIn.delay(delay).duration(420)
        : FadeInDown.delay(delay).duration(460).springify().damping(18).stiffness(140);

  return (
    <Animated.View
      entering={entering}
      exiting={exiting ? ZoomOut.duration(280) : undefined}
      pointerEvents="box-none"
    >
      {children}
    </Animated.View>
  );
}
