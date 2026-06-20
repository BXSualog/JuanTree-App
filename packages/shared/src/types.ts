export type UserRole = "USER" | "INVESTOR" | "STEWARD" | "ADMIN";

export type TreeStatus = "HEALTHY" | "MONITORING" | "AT_RISK" | "DEAD";

export const TREE_STATUSES = ["HEALTHY", "MONITORING", "AT_RISK", "DEAD"] as const;
export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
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
