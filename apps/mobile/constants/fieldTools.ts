import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export interface FieldTool {
  icon: IoniconName;
  label: string;
  description: string;
  tint: string;
  iconColor: string;
  badge?: number;
  route?: string;
}

export const FIELD_TOOLS: FieldTool[] = [
  {
    icon: "medkit-outline",
    label: "Dr. Juan",
    description: "Scan with camera or upload a photo for Dr. Juan to review",
    tint: "#DDD6FE",
    iconColor: "#6D28D9",
    route: "/(app)/tree-check",
  },
  {
    icon: "images-outline",
    label: "Native Images",
    description: "Reference gallery for Philippine native trees",
    tint: "#FDE68A",
    iconColor: "#D97706",
    route: "/(app)/native-images",
  },
  {
    icon: "leaf-outline",
    label: "Crop Intelligence",
    description: "Agarwood, ylang-ylang, and vetiver crop modules",
    tint: "#A7F3D0",
    iconColor: "#059669",
    badge: 3,
    route: "/(app)/species-hub",
  },
  {
    icon: "flask-outline",
    label: "Inoculation AI",
    description: "Aquilaria inoculation windows and resin tracking",
    tint: "#FBCFE8",
    iconColor: "#DB2777",
    route: "/(app)/inoculation-ai",
  },
  {
    icon: "school-outline",
    label: "Training library",
    description: "Guided checklists for inoculation, scouting, and measurement",
    tint: "#DBEAFE",
    iconColor: "#1D4ED8",
    route: "/(app)/training",
  },
];
