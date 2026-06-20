import type { ComponentProps } from "react";
import type { Ionicons } from "@expo/vector-icons";
import type { PhotoSetCategory, PhotoTag } from "./speciesReferenceImages";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export type SpeciesCardTheme = {
  gradient: readonly [string, string, string];
  border: string;
  softBorder: string;
  imageBorder: string;
  pillBorder: string;
  wikiBorder: string;
  accent: string;
  photoPill: readonly [string, string];
};

export const SPECIES_CARD_THEMES: SpeciesCardTheme[] = [
  {
    gradient: ["#FFFCF8", "#F5FAF7", "#ECF7F0"],
    border: "rgba(183, 228, 199, 0.58)",
    softBorder: "rgba(149, 213, 178, 0.44)",
    imageBorder: "rgba(116, 198, 157, 0.34)",
    pillBorder: "rgba(183, 228, 199, 0.5)",
    wikiBorder: "rgba(186, 230, 253, 0.48)",
    accent: "#40916C",
    photoPill: ["#F4FBF6", "#E6F7EF"],
  },
  {
    gradient: ["#FFFCF5", "#FFF7E8", "#FEF3C7"],
    border: "rgba(253, 230, 138, 0.52)",
    softBorder: "rgba(254, 215, 170, 0.46)",
    imageBorder: "rgba(251, 191, 36, 0.3)",
    pillBorder: "rgba(253, 230, 138, 0.46)",
    wikiBorder: "rgba(183, 228, 199, 0.44)",
    accent: "#B45309",
    photoPill: ["#FFFCF5", "#FEF3C7"],
  },
  {
    gradient: ["#F4FAFF", "#EFF6FF", "#E0F2FE"],
    border: "rgba(186, 230, 253, 0.55)",
    softBorder: "rgba(125, 211, 252, 0.42)",
    imageBorder: "rgba(56, 189, 248, 0.3)",
    pillBorder: "rgba(186, 230, 253, 0.48)",
    wikiBorder: "rgba(216, 180, 254, 0.42)",
    accent: "#0284C7",
    photoPill: ["#F4FAFF", "#E0F2FE"],
  },
  {
    gradient: ["#FAF5FF", "#F5F3FF", "#EDE9FE"],
    border: "rgba(216, 180, 254, 0.5)",
    softBorder: "rgba(196, 181, 253, 0.42)",
    imageBorder: "rgba(167, 139, 250, 0.3)",
    pillBorder: "rgba(216, 180, 254, 0.46)",
    wikiBorder: "rgba(254, 215, 170, 0.44)",
    accent: "#7C3AED",
    photoPill: ["#FAF5FF", "#EDE9FE"],
  },
];

export const PAGE_CHROME = {
  search: {
    outer: "rgba(183, 228, 199, 0.5)",
    inner: "rgba(149, 213, 178, 0.4)",
  },
  section: {
    outer: "rgba(186, 230, 253, 0.42)",
    inner: "rgba(125, 211, 252, 0.36)",
  },
  empty: {
    outer: "rgba(216, 180, 254, 0.42)",
    inner: "rgba(196, 181, 253, 0.36)",
  },
  footer: {
    outer: "rgba(254, 215, 170, 0.44)",
    inner: "rgba(253, 230, 138, 0.36)",
  },
  headerBtn: "rgba(183, 228, 199, 0.38)",
  fragrance: "rgba(253, 230, 138, 0.46)",
} as const;

export const TAG_THEMES: Record<
  PhotoTag,
  { bg: string; border: string; color: string }
> = {
  Leaf: { bg: "#F4FBF6", border: "rgba(183, 228, 199, 0.52)", color: "#40916C" },
  Bark: { bg: "#FFFAF6", border: "rgba(254, 215, 170, 0.48)", color: "#92600A" },
  Flower: { bg: "#FFF7FB", border: "rgba(251, 207, 232, 0.48)", color: "#BE185D" },
  Canopy: { bg: "#F4FAFF", border: "rgba(186, 230, 253, 0.5)", color: "#0284C7" },
  Healthy: { bg: "#F3FAF6", border: "rgba(149, 213, 178, 0.5)", color: "#2D6A4F" },
  Stress: { bg: "#FFFAF6", border: "rgba(254, 215, 170, 0.5)", color: "#B45309" },
  Inoculation: { bg: "#F5F3FF", border: "rgba(216, 180, 254, 0.48)", color: "#7C3AED" },
};

export type CategoryTheme = {
  gradient: readonly [string, string, string];
  border: string;
  softBorder: string;
  panelBorder: string;
  tipBorder: string;
  iconBorder: string;
  imageBorder: string;
  orb: string;
  iconBg: string;
  accent: string;
  icon: IoniconName;
};

export const CATEGORY_THEMES: Record<PhotoSetCategory, CategoryTheme> = {
  identification: {
    gradient: ["#F3FAF6", "#ECF7F0", "#E4F3EA"],
    border: "rgba(183, 228, 199, 0.55)",
    softBorder: "rgba(149, 213, 178, 0.42)",
    panelBorder: "rgba(116, 198, 157, 0.32)",
    tipBorder: "rgba(183, 228, 199, 0.4)",
    iconBorder: "rgba(183, 228, 199, 0.46)",
    imageBorder: "rgba(149, 213, 178, 0.28)",
    orb: "rgba(116, 198, 157, 0.14)",
    iconBg: "rgba(116, 198, 157, 0.18)",
    accent: "#40916C",
    icon: "leaf-outline",
  },
  health: {
    gradient: ["#FFFCF5", "#FFF7E8", "#FEF3C7"],
    border: "rgba(253, 230, 138, 0.52)",
    softBorder: "rgba(254, 215, 170, 0.44)",
    panelBorder: "rgba(251, 191, 36, 0.3)",
    tipBorder: "rgba(254, 215, 170, 0.42)",
    iconBorder: "rgba(253, 230, 138, 0.44)",
    imageBorder: "rgba(253, 230, 138, 0.26)",
    orb: "rgba(251, 191, 36, 0.12)",
    iconBg: "rgba(251, 191, 36, 0.16)",
    accent: "#B45309",
    icon: "heart-outline",
  },
  inoculation: {
    gradient: ["#FAF5FF", "#F5F3FF", "#EDE9FE"],
    border: "rgba(216, 180, 254, 0.5)",
    softBorder: "rgba(196, 181, 253, 0.42)",
    panelBorder: "rgba(167, 139, 250, 0.3)",
    tipBorder: "rgba(216, 180, 254, 0.4)",
    iconBorder: "rgba(216, 180, 254, 0.44)",
    imageBorder: "rgba(196, 181, 253, 0.26)",
    orb: "rgba(167, 139, 250, 0.12)",
    iconBg: "rgba(167, 139, 250, 0.16)",
    accent: "#7C3AED",
    icon: "git-branch-outline",
  },
};

export const LINK_CHROME = {
  wiki: {
    outer: "rgba(186, 230, 253, 0.48)",
    inner: "rgba(125, 211, 252, 0.36)",
  },
  crop: {
    outer: "rgba(183, 228, 199, 0.48)",
    inner: "rgba(149, 213, 178, 0.36)",
  },
} as const;

export function getSpeciesCardTheme(id: string): SpeciesCardTheme {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash + id.charCodeAt(i)) % SPECIES_CARD_THEMES.length;
  }
  return SPECIES_CARD_THEMES[hash];
}
