import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { AuthUser } from "@juantreeph/shared";

const KEYS = {
  accessToken: "jt_access_token",
  refreshToken: "jt_refresh_token",
  expiresAt: "jt_session_expires_at",
  user: "jt_user",
};

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  user: AuthUser;
}

const isWeb = Platform.OS === "web";

async function setItem(key: string, value: string) {
  if (isWeb) {
    localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getItem(key: string) {
  if (isWeb) {
    return localStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function deleteItem(key: string) {
  if (isWeb) {
    localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveSession(session: StoredSession): Promise<void> {
  await Promise.all([
    setItem(KEYS.accessToken, session.accessToken),
    setItem(KEYS.refreshToken, session.refreshToken),
    setItem(KEYS.expiresAt, session.expiresAt),
    setItem(KEYS.user, JSON.stringify(session.user)),
  ]);
}

export async function loadSession(): Promise<StoredSession | null> {
  const [accessToken, refreshToken, expiresAt, userJson] = await Promise.all([
    getItem(KEYS.accessToken),
    getItem(KEYS.refreshToken),
    getItem(KEYS.expiresAt),
    getItem(KEYS.user),
  ]);

  if (!accessToken || !refreshToken || !expiresAt || !userJson) {
    return null;
  }

  return {
    accessToken,
    refreshToken,
    expiresAt,
    user: JSON.parse(userJson) as AuthUser,
  };
}

export async function clearSession(): Promise<void> {
  await Promise.all([
    deleteItem(KEYS.accessToken),
    deleteItem(KEYS.refreshToken),
    deleteItem(KEYS.expiresAt),
    deleteItem(KEYS.user),
  ]);
}

export function isSessionValid(expiresAt: string): boolean {
  return new Date(expiresAt).getTime() > Date.now();
}

function decodeJwtPayload(token: string): { exp?: number } | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    if (typeof globalThis.atob !== "function") return null;
    return JSON.parse(globalThis.atob(padded)) as { exp?: number };
  } catch {
    return null;
  }
}

export function isAccessTokenValid(accessToken: string, bufferMs = 60_000): boolean {
  const payload = decodeJwtPayload(accessToken);
  if (!payload?.exp) return false;
  return payload.exp * 1000 > Date.now() + bufferMs;
}
