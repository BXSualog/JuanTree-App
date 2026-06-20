import { Platform, type ViewStyle } from "react-native";

function shadow(
  webBoxShadow: string,
  native: ViewStyle,
): ViewStyle {
  return Platform.select({
    web: { boxShadow: webBoxShadow },
    default: native,
  }) as ViewStyle;
}

export const shadows = {
  badge: shadow("0 4px 12px rgba(45, 106, 79, 0.12)", {
    shadowColor: "#2D6A4F",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  }),
  card: shadow("0 8px 20px rgba(27, 67, 50, 0.08)", {
    shadowColor: "#1B4332",
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  }),
  button: shadow("0 4px 10px rgba(27, 67, 50, 0.25)", {
    shadowColor: "#1B4332",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  }),
};
