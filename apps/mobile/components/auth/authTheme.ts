/** Soft, colorful palette used across auth screens */
export const authTheme = {
  bodyGradient: ["#F0FAF4", "#F7FBF8", "#EEF8F1", "#E8F5EC"] as const,
  bodyGradientLocations: [0, 0.35, 0.7, 1] as const,
  bodyBase: "#F4FAF6",
  headerGradient: ["#1B4332", "#2D6A4F", "#40916C", "#52B788", "#74C69D"] as const,
  headerGlowWarm: "rgba(244, 226, 133, 0.35)",
  headerGlowCool: "rgba(168, 218, 220, 0.28)",
  titleAccent: "#2D6A4F",
  subtitle: "#52796F",
  fieldIcons: {
    mail: { bg: "#D8F3DC", icon: "#40916C" },
    lock: { bg: "#E9F7EC", icon: "#2D6A4F" },
    person: { bg: "#E8F5EC", icon: "#52B788" },
    shield: { bg: "#EEF8F1", icon: "#74C69D" },
    default: { bg: "#E9F7EC", icon: "#40916C" },
  },
  buttonPrimary: ["#74C69D", "#52B788", "#40916C", "#2D6A4F"] as const,
  buttonOutlineBg: "#F0FAF4",
  buttonOutlineBorder: "#52B788",
};
