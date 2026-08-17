import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export interface StewardQuickAction {
  icon: IoniconName;
  label: string;
  tint: string;
  iconColor: string;
  route: string;
}

export const STEWARD_QUICK_ACTIONS: StewardQuickAction[] = [
  {
    icon: "scan-outline",
    label: "Tree Scan",
    tint: "#E0F4EF",
    iconColor: "#2D9E7E",
    route: "/(app)/tree-scan",
  },
  {
    icon: "add-circle-outline",
    label: "Add tree",
    tint: "#FEF9E7",
    iconColor: "#D4A017",
    route: "/(app)/steward/add-tree",
  },
  {
    icon: "clipboard-outline",
    label: "Quick visit log",
    tint: "#E8EFFD",
    iconColor: "#1D4ED8",
    route: "/(app)/quick-visit",
  },
  {
    icon: "barcode-outline",
    label: "Tree tag lookup",
    tint: "#F3E8FD",
    iconColor: "#7C3AED",
    route: "/(app)/tree-tag-lookup",
  },
  {
    icon: "images-outline",
    label: "Native Images",
    tint: "#FEF9E7",
    iconColor: "#D4A017",
    route: "/(app)/native-images",
  },
  {
    icon: "git-network-outline",
    label: "Crop Intelligence",
    tint: "#E8EFFD",
    iconColor: "#1D4ED8",
    route: "/(app)/species-hub",
  },
  {
    icon: "flask-outline",
    label: "Inoculation AI",
    tint: "#FDECEA",
    iconColor: "#D93025",
    route: "/(app)/inoculation-ai",
  },
  {
    icon: "school-outline",
    label: "Training",
    tint: "#DBEAFE",
    iconColor: "#1D4ED8",
    route: "/(app)/training",
  },
];
