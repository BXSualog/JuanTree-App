import type { TreeStatus } from "@prisma/client";

export type PlotHealthBadge = "ACTION_NEEDED" | "MONITORING" | "HEALTHY";

export function getPlotHealthBadge(statuses: TreeStatus[]): PlotHealthBadge {
  if (statuses.some((status) => status === "AT_RISK" || status === "DEAD")) {
    return "ACTION_NEEDED";
  }
  if (statuses.some((status) => status === "MONITORING")) {
    return "MONITORING";
  }
  return "HEALTHY";
}

export function formatThreadTime(date: Date): string {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMessageDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.floor((startOfToday.getTime() - startOfMessageDay.getTime()) / 86400000);

  if (diffDays === 0) {
    return date.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit", hour12: true });
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return date.toLocaleDateString("en-PH", { weekday: "short" });
  return date.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
}

export function formatChatTime(date: Date): string {
  return date.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit", hour12: true });
}

export function formatChatDateLabel(date: Date): string {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMessageDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.floor((startOfToday.getTime() - startOfMessageDay.getTime()) / 86400000);

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString("en-PH", { weekday: "long", month: "short", day: "numeric" });
}
