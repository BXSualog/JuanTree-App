export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

const TOKEN_KEY = "jt_admin_token";
const REFRESH_KEY = "jt_admin_refresh";
const USER_KEY = "jt_admin_user";

export function getAdminToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getAdminRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY);
}

export function getAdminUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function setAdminSession(token: string, refresh: string, user: AuthUser) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(REFRESH_KEY, refresh);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAdminSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

export function isAdminAuthenticated(): boolean {
  return Boolean(getAdminToken() && getAdminUser());
}
