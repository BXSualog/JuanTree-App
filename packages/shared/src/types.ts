export type UserRole = "USER" | "INVESTOR" | "STEWARD" | "ADMIN";

export type TreeStatus = "HEALTHY" | "MONITORING" | "AT_RISK" | "DEAD";

export const TREE_STATUSES = ["HEALTHY", "MONITORING", "AT_RISK", "DEAD"] as const;

/** User-facing plant health labels (API/DB enums unchanged). */
export const TREE_STATUS_LABELS: Record<TreeStatus, string> = {
  HEALTHY: "Healthy",
  MONITORING: "Due Care",
  AT_RISK: "Intensive Care",
  DEAD: "Dead",
};

export function getTreeStatusLabel(status: string): string {
  return TREE_STATUS_LABELS[status as TreeStatus] ?? status.replace(/_/g, " ");
}

/** User-facing role labels (API/DB enums unchanged). */
export const USER_ROLE_LABELS: Record<UserRole, string> = {
  USER: "User",
  INVESTOR: "Co-Planter",
  STEWARD: "Steward",
  ADMIN: "Admin",
};

export const USER_ROLE_LABEL_FULL: Record<UserRole, string> = {
  USER: "User",
  INVESTOR: "Co-Planter / Agarpreneur",
  STEWARD: "Steward",
  ADMIN: "Admin",
};

export function getUserRoleLabel(role: string, full = false): string {
  const map = full ? USER_ROLE_LABEL_FULL : USER_ROLE_LABELS;
  return map[role as UserRole] ?? role;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  phone?: string | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

export interface AuthResponse {
  user: AuthUser;
  tokens: AuthTokens;
}
