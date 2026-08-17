import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AuthUser } from "@aquillarai/shared";
import { api, setAuthSyncCallback } from "../lib/api";
import { registerForPushNotifications, unregisterPushNotifications } from "../lib/pushNotifications";
import {
  clearSession,
  isAccessTokenValid,
  isSessionValid,
  loadSession,
  saveSession,
  type StoredSession,
} from "../lib/session";

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (fullName: string, email: string, password: string) => Promise<AuthUser>;
  redeemInvestorCode: (code: string) => Promise<AuthUser>;
  updateUser: (user: AuthUser) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function persistAuthResponse(response: Awaited<ReturnType<typeof api.login>>) {
  const session: StoredSession = {
    accessToken: response.tokens.accessToken,
    refreshToken: response.tokens.refreshToken,
    expiresAt: response.tokens.expiresAt,
    user: response.user,
  };
  await saveSession(session);
  return session;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const pushTokenRef = useRef<string | null>(null);

  const syncPush = useCallback(async (token: string | null) => {
    if (!token) return;
    try {
      pushTokenRef.current = await registerForPushNotifications(token);
    } catch {
      pushTokenRef.current = null;
    }
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const session = await loadSession();
      if (!session) {
        return;
      }

      if (!isSessionValid(session.expiresAt)) {
        await clearSession();
        return;
      }

      if (isAccessTokenValid(session.accessToken)) {
        let activeUser = session.user;
        try {
          const { user: freshUser } = await api.getMe(session.accessToken);
          activeUser = freshUser;
          await saveSession({ ...session, user: freshUser });
        } catch {
          // Use cached profile if profile sync fails offline.
        }
        setUser(activeUser);
        setAccessToken(session.accessToken);
        setRefreshToken(session.refreshToken);
        void syncPush(session.accessToken);
        return;
      }

      try {
        const refreshed = await api.refresh(session.refreshToken);
        const next = await persistAuthResponse(refreshed);
        setUser(next.user);
        setAccessToken(next.accessToken);
        setRefreshToken(next.refreshToken);
        void syncPush(next.accessToken);
      } catch {
        await clearSession();
      }
    } finally {
      setIsLoading(false);
    }
  }, [syncPush]);

  useEffect(() => {
    setAuthSyncCallback((session) => {
      if (!session) {
        setUser(null);
        setAccessToken(null);
        setRefreshToken(null);
        return;
      }
      setUser(session.user);
      setAccessToken(session.accessToken);
      setRefreshToken(session.refreshToken);
    });
    return () => setAuthSyncCallback(null);
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.login({ email, password });
    const session = await persistAuthResponse(response);
    setUser(session.user);
    setAccessToken(session.accessToken);
    setRefreshToken(session.refreshToken);
    void syncPush(session.accessToken);
    return session.user;
  }, [syncPush]);

  const register = useCallback(async (fullName: string, email: string, password: string) => {
    const response = await api.register({ fullName, email, password });
    const session = await persistAuthResponse(response);
    setUser(session.user);
    setAccessToken(session.accessToken);
    setRefreshToken(session.refreshToken);
    void syncPush(session.accessToken);
    return session.user;
  }, [syncPush]);

  const redeemInvestorCode = useCallback(async (code: string) => {
    if (!accessToken) {
      throw new Error("You must be logged in to redeem an investor access code");
    }
    const response = await api.redeemInvestorCode(accessToken, code);
    const session = await persistAuthResponse(response);
    setUser(session.user);
    setAccessToken(session.accessToken);
    setRefreshToken(session.refreshToken);
    return session.user;
  }, [accessToken]);

  const updateUser = useCallback(async (nextUser: AuthUser) => {
    setUser(nextUser);
    const session = await loadSession();
    if (session) {
      await saveSession({ ...session, user: nextUser });
    }
  }, []);

  const logout = useCallback(async () => {
    if (accessToken) {
      await unregisterPushNotifications(accessToken, pushTokenRef.current);
      pushTokenRef.current = null;
    }
    if (accessToken && refreshToken) {
      try {
        await api.logout(accessToken, refreshToken);
      } catch {
        // ignore network errors on logout
      }
    }
    await clearSession();
    setUser(null);
    setAccessToken(null);
    setRefreshToken(null);
  }, [accessToken, refreshToken]);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      isLoading,
      login,
      register,
      redeemInvestorCode,
      updateUser,
      logout,
    }),
    [user, accessToken, isLoading, login, register, redeemInvestorCode, updateUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
