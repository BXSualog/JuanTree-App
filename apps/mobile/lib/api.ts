import Constants from "expo-constants";
import { parseApiError, type AuthResponse, type AuthUser, type TreeStatus } from "@aquillarai/shared";
import type { TreeMapPin } from "../components/map/types";
import {
  clearSession,
  isSessionValid,
  loadSession,
  saveSession,
  type StoredSession,
} from "./session";

const API_PORT = 3001;

function getDevApiUrl(): string | undefined {
  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri) return undefined;
  const host = hostUri.split(":")[0];
  if (!host || host === "localhost" || host === "127.0.0.1") return undefined;
  return `http://${host}:${API_PORT}`;
}

const API_URL =
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
  process.env.EXPO_PUBLIC_API_URL ??
  getDevApiUrl() ??
  `http://localhost:${API_PORT}`;

const NO_AUTH_RETRY_PATHS = new Set(["/auth/refresh", "/auth/login", "/auth/register"]);

type AuthSyncCallback = (session: StoredSession | null) => void;
let authSyncCallback: AuthSyncCallback | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function setAuthSyncCallback(callback: AuthSyncCallback | null) {
  authSyncCallback = callback;
}

async function persistAuthResponse(response: AuthResponse): Promise<StoredSession> {
  const session: StoredSession = {
    accessToken: response.tokens.accessToken,
    refreshToken: response.tokens.refreshToken,
    expiresAt: response.tokens.expiresAt,
    user: response.user,
  };
  await saveSession(session);
  authSyncCallback?.(session);
  return session;
}

async function refreshAccessToken(): Promise<string | null> {
  const session = await loadSession();
  if (!session?.refreshToken || !isSessionValid(session.expiresAt)) {
    return null;
  }

  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: session.refreshToken }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return null;

  const next = await persistAuthResponse(data as AuthResponse);
  return next.accessToken;
}

async function refreshAccessTokenOnce(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = refreshAccessToken().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
  retried = false,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (response.status === 401 && token && !retried && !NO_AUTH_RETRY_PATHS.has(path)) {
    const newToken = await refreshAccessTokenOnce();
    if (!newToken) {
      await clearSession();
      authSyncCallback?.(null);
      throw new Error("Session expired. Please sign in again.");
    }
    return request(path, options, newToken, true);
  }

  if (!response.ok) {
    throw new Error(parseApiError(data.error));
  }
  return data as T;
}

export interface ApiTree {
  id: string;
  tag: string;
  species: string;
  plot: string;
  plotId: string;
  height: string | null;
  diameter?: string | null;
  ageMonths?: number | null;
  soilMoisture?: number | null;
  photoUrl?: string | null;
  status: TreeStatus;
  lat: number;
  lng: number;
}

export interface ApiMapPlot {
  id: string;
  name: string;
  centerLat: number;
  centerLng: number;
  hectares: number;
  species: string | null;
  boundaryGeojson: unknown;
  treeCount: number;
  healthyCount: number;
  monitoringCount: number;
  atRiskCount: number;
}

export interface ApiMessageThread {
  id: string;
  name: string;
  plot: string;
  plotId?: string | null;
  preview: string;
  time: string;
  unreadCount: number;
  plotStatus: "ACTION_NEEDED" | "MONITORING" | "HEALTHY";
  plotActive: boolean;
  photoUrl?: string | null;
  isOnline?: boolean;
}

export interface ApiChatMessage {
  id: string;
  body: string;
  attachmentUrl: string | null;
  createdAt: string;
  time: string;
  dateLabel: string;
  isMine: boolean;
  isRead: boolean;
  senderName: string;
}

export interface ApiChatConversation {
  id: string;
  plot: string;
  contactName: string;
}

export interface ApiActivityItem {
  id: string;
  icon: string;
  title: string;
  time: string;
  detail: string;
}

export interface ApiAvailablePlot {
  id: string;
  name: string;
  species: string | null;
  hectares: number;
  remainingHectares: number;
  treeCount: number;
  centerLat: number;
  centerLng: number;
  status: string;
  hasSteward: boolean;
}

export interface ApiTreeMetric {
  recordedAt: string;
  heightM: number | null;
  diameterCm: number | null;
  soilMoistureLevel: number | null;
  healthScore: number | null;
}

export interface ApiPlotReport {
  id: string;
  type: "FIELD_VISIT" | "SCAN" | "INOCULATION";
  title: string;
  detail: string;
  time: string;
  occurredAt: string;
  photoUrl: string | null;
}

export interface ApiNotificationPrefs {
  messages: boolean;
  fieldVisits: boolean;
  healthAlerts: boolean;
  pushEnabled: boolean;
}

export interface ApiWeather {
  temperature: number;
  status: string;
  elevation?: number;
  location?: string;
  hourly: Array<{ time: string; icon: string; temp: string }>;
}

export interface ApiGeoPlace {
  municipality: string;
  province: string;
}

/** Convert a cm string from the API (e.g. "15 cm") to inches (e.g. '5.9"'). */
export function formatDiameterInches(val: string | null | undefined): string | null {
  if (!val) return null;
  const num = parseFloat(val);
  if (isNaN(num)) return val;
  return `${(num / 2.54).toFixed(1)}"`;
}

export interface ApiFieldTask {
  id: string;
  type: "MEASURE" | "AT_RISK" | "HEALTH_CHECK";
  label: string;
  count: number;
  urgent: boolean;
}

export interface ApiInvestorFieldProgress {
  id: string;
  fullName: string;
  hectaresOwned: number;
  completionPercent: number;
}

export interface ApiStewardAssignment {
  id: string;
  plotId: string;
  plotName: string;
  treeCount: number;
  treesMeasured: number;
  treesNeedingMeasurement: number;
  atRiskCount: number;
  completionPercent: number;
  tasks: ApiFieldTask[];
  investors: ApiInvestorFieldProgress[];
}

export interface ApiFieldVisitItem {
  id: string;
  plotId: string;
  plotName: string;
  treeId: string | null;
  treeTag: string | null;
  treeSpecies: string | null;
  visitedAt: string;
  time: string;
  lat: number;
  lng: number;
  accuracyM: number | null;
  notes: string | null;
  healthScore: number | null;
  syncStatus: string;
  photoUrl: string | null;
}

export interface ApiWorkSummary {
  visitsThisWeek: number;
  treesMeasuredThisWeek: number;
  visitsThisMonth: number;
  pendingSyncCount: number;
}

export interface ApiInoculationCandidate {
  treeId: string;
  tag: string;
  plot: string;
  plotId: string;
  ageYears: number;
  dbhCm: number;
  healthStatus: TreeStatus;
  eligible: boolean;
  urgent: boolean;
}

export interface ApiInoculationEvent {
  id: string;
  treeId: string;
  treeTag?: string;
  treeSpecies?: string;
  plotId: string;
  plotName?: string;
  performedAt: string;
  compoundBatch: string | null;
  method: string | null;
  resinPhase: string;
  notes: string | null;
  photoUrls: string[];
}

export type CreateFieldVisitBody = {
  plotId: string;
  treeId?: string;
  clientVisitId?: string;
  visitedAt?: string;
  lat: number;
  lng: number;
  accuracyM?: number;
  notes?: string;
  healthScore?: number;
  heightM?: number;
  diameterCm?: number;
  canopySizeM?: number;
  soilMoistureLevel?: number;
  treeStatus?: TreeStatus;
  photoDataUrls?: string[];
};

export interface ApiNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
}

export interface ApiStewardApplication {
  id: string;
  status: string;
  motivation?: string;
  experience?: string;
  rejectReason?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export function toMapPin(tree: ApiTree): TreeMapPin {
  return {
    id: tree.id,
    tag: tree.tag,
    species: tree.species,
    plot: tree.plot,
    plotId: tree.plotId,
    lat: tree.lat,
    lng: tree.lng,
    status: tree.status,
    height: tree.height,
    diameter: tree.diameter,
    ageMonths: tree.ageMonths,
    soilMoisture: tree.soilMoisture,
    photoUrl: tree.photoUrl,
  };
}

export const api = {
  register(body: { fullName: string; email: string; password: string; phone?: string }) {
    return request<AuthResponse>("/auth/register", { method: "POST", body: JSON.stringify(body) });
  },
  login(body: { email: string; password: string }) {
    return request<AuthResponse>("/auth/login", { method: "POST", body: JSON.stringify(body) });
  },
  refresh(refreshToken: string) {
    return request<AuthResponse>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
    });
  },
  logout(accessToken: string, refreshToken: string) {
    return request<{ ok: boolean }>(
      "/auth/logout",
      { method: "POST", body: JSON.stringify({ refreshToken }) },
      accessToken,
    );
  },
  getMe(accessToken: string) {
    return request<{ user: AuthUser }>("/auth/me", {}, accessToken);
  },
  updateProfile(accessToken: string, body: { fullName?: string; phone?: string | null }) {
    return request<{ user: AuthUser }>(
      "/auth/me",
      { method: "PATCH", body: JSON.stringify(body) },
      accessToken,
    );
  },
  getPortfolio(accessToken: string) {
    return request<{
      summary: {
        totalTrees: number;
        totalHectares: number;
        healthyCount: number;
        atRiskCount: number;
        plotCount: number;
        healthPercent: number;
      };
      investments: Array<{
        id: string;
        hectaresOwned: number;
        investedAt: string;
        plot: {
          id: string;
          name: string;
          species: string | null;
          hectares: number;
          treeCount: number;
        };
      }>;
    }>("/investments/me", {}, accessToken);
  },
  getAvailablePlots(accessToken: string) {
    return request<{ plots: ApiAvailablePlot[] }>("/plots/available", {}, accessToken);
  },
  createInvestment(accessToken: string, body: { plotId: string; hectaresOwned: number }) {
    return request<{
      investment: {
        id: string;
        hectaresOwned: number;
        investedAt: string;
        plot: {
          id: string;
          name: string;
          species: string | null;
          hectares: number;
          treeCount: number;
        };
      };
    }>("/investments", { method: "POST", body: JSON.stringify(body) }, accessToken);
  },
  getTrees(accessToken: string) {
    return request<{ trees: ApiTree[] }>("/trees", {}, accessToken);
  },
  getTreeDetail(accessToken: string, treeId: string) {
    return request<{ tree: ApiTree & { lastMeasuredAt?: string | null; canopySizeM?: number | null }; metrics: ApiTreeMetric[] }>(
      `/trees/${treeId}`,
      {},
      accessToken,
    );
  },
  getTreeMap(accessToken: string) {
    return request<{ trees: ApiTree[]; plots: ApiMapPlot[] }>("/trees/map", {}, accessToken);
  },
  getPlotReports(accessToken: string, plotId: string) {
    return request<{
      plot: { id: string; name: string; species: string | null };
      reports: ApiPlotReport[];
    }>(`/plots/${plotId}/reports`, {}, accessToken);
  },
  getMessageThreads(accessToken: string) {
    return request<{ threads: ApiMessageThread[] }>("/conversations", {}, accessToken);
  },
  startConversation(accessToken: string, plotId: string) {
    return request<{ conversationId: string; created: boolean }>(
      "/conversations",
      { method: "POST", body: JSON.stringify({ plotId }) },
      accessToken,
    );
  },
  getStewardMessageThreads(accessToken: string) {
    return request<{ threads: ApiMessageThread[] }>("/conversations/steward", {}, accessToken);
  },
  getConversationMessages(accessToken: string, conversationId: string) {
    return request<{ conversation: ApiChatConversation; messages: ApiChatMessage[] }>(
      `/conversations/${conversationId}/messages`,
      {},
      accessToken,
    );
  },
  sendMessage(accessToken: string, conversationId: string, body: string) {
    return request<{ message: ApiChatMessage }>(
      `/conversations/${conversationId}/messages`,
      { method: "POST", body: JSON.stringify({ body }) },
      accessToken,
    );
  },
  getActivity(accessToken: string) {
    return request<{ activity: ApiActivityItem[] }>("/investments/me/activity", {}, accessToken);
  },
  getWeather(accessToken: string, coords?: { lat: number; lng: number }) {
    const query = coords ? `?lat=${coords.lat}&lng=${coords.lng}` : "";
    return request<ApiWeather>(`/weather${query}`, {}, accessToken);
  },
  reverseGeocode(accessToken: string, coords: { lat: number; lng: number }) {
    return request<{ place: ApiGeoPlace }>(
      `/geocode/reverse?lat=${coords.lat}&lng=${coords.lng}`,
      {},
      accessToken,
    );
  },
  getStewardAssignments(accessToken: string) {
    return request<{
      assignments: ApiStewardAssignment[];
      summary: {
        plotCount: number;
        overdueVisits: number;
        totalTrees: number;
        totalNeedingMeasurement: number;
        overallCompletionPercent: number;
      };
    }>("/steward/assignments/me", {}, accessToken);
  },
  getStewardTrees(accessToken: string) {
    return request<{ trees: ApiTree[] }>("/steward/trees", {}, accessToken);
  },
  createStewardTree(
    accessToken: string,
    body: { plotId: string; lat: number; lng: number; species: string },
  ) {
    return request<{
      tree: ApiTree;
      auto: { tag: string; ageYears: number; ageLabel: string; status: string; plantedAt: string };
    }>(
      "/steward/trees",
      { method: "POST", body: JSON.stringify(body) },
      accessToken,
    );
  },
  lookupStewardTreeByTag(accessToken: string, tag: string) {
    const query = encodeURIComponent(tag.trim());
    return request<{ tree: ApiTree }>(`/steward/trees/lookup?tag=${query}`, {}, accessToken);
  },
  createFieldVisit(
    accessToken: string,
    body: CreateFieldVisitBody,
  ) {
    return request<{
      visit: {
        id: string;
        plotId: string;
        treeId: string | null;
        visitedAt: string;
        lat: number;
        lng: number;
        accuracyM: number | null;
        notes: string | null;
        healthScore: number | null;
        photoUrls?: string[];
      };
    }>(
      "/steward/field-visits",
      { method: "POST", body: JSON.stringify(body) },
      accessToken,
    );
  },
  updateStewardTree(
    accessToken: string,
    treeId: string,
    body: {
      heightM?: number;
      diameterCm?: number;
      canopySizeM?: number;
      soilMoistureLevel?: number;
      status?: TreeStatus;
      healthScore?: number;
      notes?: string;
      lat?: number;
      lng?: number;
      accuracyM?: number;
    },
  ) {
    return request<{
      tree: ApiTree;
      visit: { id: string; visitedAt: string };
    }>(`/steward/trees/${treeId}`, { method: "PATCH", body: JSON.stringify(body) }, accessToken);
  },
  getStewardFieldVisits(accessToken: string, params?: { plotId?: string; cursor?: string; limit?: number }) {
    const query = new URLSearchParams();
    if (params?.plotId) query.set("plotId", params.plotId);
    if (params?.cursor) query.set("cursor", params.cursor);
    if (params?.limit) query.set("limit", String(params.limit));
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return request<{ visits: ApiFieldVisitItem[]; nextCursor: string | null }>(
      `/steward/field-visits${suffix}`,
      {},
      accessToken,
    );
  },
  getStewardWorkSummary(accessToken: string) {
    return request<{ summary: ApiWorkSummary }>("/steward/work-summary", {}, accessToken);
  },
  getInoculationCandidates(accessToken: string) {
    return request<{ trees: ApiInoculationCandidate[]; urgentCount: number }>(
      "/steward/inoculation-candidates",
      {},
      accessToken,
    );
  },
  getInoculations(accessToken: string, treeId?: string) {
    const query = treeId ? `?treeId=${encodeURIComponent(treeId)}` : "";
    return request<{ inoculations: ApiInoculationEvent[] }>(
      `/steward/inoculations${query}`,
      {},
      accessToken,
    );
  },
  createInoculation(
    accessToken: string,
    body: {
      treeId: string;
      lat: number;
      lng: number;
      performedAt?: string;
      compoundBatch?: string;
      method?: string;
      resinPhase?: "PRE_INOCULATION" | "ACTIVE_INDUCTION" | "POST_INOCULATION" | "EXTRACTION_READY";
      notes?: string;
      scanId?: string;
      photoDataUrls?: string[];
    },
  ) {
    return request<{
      inoculation: {
        id: string;
        treeId: string;
        plotId: string;
        performedAt: string;
        compoundBatch: string | null;
        method: string | null;
        resinPhase: string;
        notes: string | null;
        photoUrls: string[];
      };
    }>("/steward/inoculations", { method: "POST", body: JSON.stringify(body) }, accessToken);
  },
  batchSyncFieldVisits(accessToken: string, visits: CreateFieldVisitBody[]) {
    return request<{
      synced: number;
      failed: number;
      results: Array<{ clientVisitId?: string; visitId: string; deduplicated: boolean }>;
    }>(
      "/steward/field-visits/batch-sync",
      { method: "POST", body: JSON.stringify({ visits }) },
      accessToken,
    );
  },
  uploadVisitPhoto(
    accessToken: string,
    visitId: string,
    body: { imageDataUrl: string; lat?: number; lng?: number },
  ) {
    return request<{ photo: { id: string; storageUrl: string; capturedAt: string } }>(
      `/steward/field-visits/${visitId}/photos`,
      { method: "POST", body: JSON.stringify(body) },
      accessToken,
    );
  },
  startStewardConversation(accessToken: string, plotId: string) {
    return request<{ conversationId: string; created: boolean }>(
      "/conversations/steward/start",
      { method: "POST", body: JSON.stringify({ plotId }) },
      accessToken,
    );
  },
  getNotifications(accessToken: string) {
    return request<{ notifications: ApiNotification[]; unreadCount: number }>(
      "/notifications",
      {},
      accessToken,
    );
  },
  getNotificationPreferences(accessToken: string) {
    return request<{ preferences: ApiNotificationPrefs }>(
      "/notifications/preferences",
      {},
      accessToken,
    );
  },
  updateNotificationPreferences(accessToken: string, preferences: ApiNotificationPrefs) {
    return request<{ preferences: ApiNotificationPrefs }>(
      "/notifications/preferences",
      { method: "PATCH", body: JSON.stringify(preferences) },
      accessToken,
    );
  },
  registerDeviceToken(accessToken: string, body: { token: string; platform: "ios" | "android" | "web" }) {
    return request<{ ok: boolean }>(
      "/notifications/device-token",
      { method: "POST", body: JSON.stringify(body) },
      accessToken,
    );
  },
  unregisterDeviceToken(accessToken: string, token: string) {
    return request<{ ok: boolean }>(
      "/notifications/device-token",
      { method: "DELETE", body: JSON.stringify({ token }) },
      accessToken,
    );
  },
  markAllNotificationsRead(accessToken: string) {
    return request<{ ok: boolean }>("/notifications/read-all", { method: "PATCH" }, accessToken);
  },
  markNotificationRead(accessToken: string, id: string) {
    return request<{ ok: boolean }>(`/notifications/${id}/read`, { method: "PATCH" }, accessToken);
  },
  submitStewardApplication(
    accessToken: string,
    body: { motivation: string; experience: string; documentsUrl?: string },
  ) {
    return request<{ application: { id: string; status: string; createdAt: string } }>(
      "/steward-applications",
      { method: "POST", body: JSON.stringify(body) },
      accessToken,
    );
  },
  getStewardApplication(accessToken: string) {
    return request<{ application: ApiStewardApplication | null }>("/steward-applications/me", {}, accessToken);
  },
  redeemInvestorCode(accessToken: string, code: string) {
    return request<AuthResponse>(
      "/auth/redeem-investor-code",
      { method: "POST", body: JSON.stringify({ code }) },
      accessToken,
    );
  },
};
