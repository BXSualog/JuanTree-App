import { Platform, StatusBar } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { layout } from "../constants/theme";

export function useHeaderTopPadding(): number {
  const insets = useSafeAreaInsets();
  const platformFallback =
    Platform.OS === "web"
      ? layout.headerWebMinTop
      : Platform.OS === "android"
        ? StatusBar.currentHeight ?? layout.headerNativeMinTop
        : layout.headerNativeMinTop;

  return Math.max(insets.top, platformFallback) + layout.headerPaddingTop;
}
