/** User-facing labels (API/DB enums unchanged). */

export const TREE_STATUS_LABELS: Record<string, string> = {
  HEALTHY: "Healthy",
  MONITORING: "Due Care",
  AT_RISK: "Intensive Care",
  DEAD: "Dead",
};

export function getTreeStatusLabel(status: string): string {
  return TREE_STATUS_LABELS[status] ?? status.replace(/_/g, " ");
}

export const USER_ROLE_LABELS: Record<string, string> = {
  USER: "User",
  INVESTOR: "Co-Planter",
  STEWARD: "Steward",
  ADMIN: "Admin",
  ALL: "All",
};

export function getUserRoleLabel(role: string): string {
  return USER_ROLE_LABELS[role] ?? role;
}
