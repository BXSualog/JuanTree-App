import {
  clearAdminSession,
  getAdminRefreshToken,
  getAdminToken,
  setAdminSession,
} from "./auth";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

export interface InvestorInvite {
  id: string;
  code: string;
  assignedEmail: string | null;
  label: string | null;
  status: "PENDING" | "REDEEMED" | "EXPIRED";
  createdAt: string;
  expiresAt: string | null;
  redeemedAt: string | null;
  redeemedBy: { id: string; fullName: string; email: string } | null;
  createdBy: { id: string; fullName: string } | null;
}

export interface DashboardStats {
  unassignedPlots: number;
  activePlots: number;
  totalTrees: number;
  atRiskPercent: number;
  healthPercent: number;
  visitsThisWeek: number;
  pendingInvestorCodes: number;
  activeStewards: number;
}

export interface AttentionItem {
  id: string;
  title: string;
  detail: string;
  level: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  detail: string;
  time: string;
}

export interface StewardAccount {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: string;
  profileImageUrl: string | null;
  createdAt: string;
  plotsAssigned: Array<{ id: string; name: string }>;
  lastVisitAt: string | null;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  createdAt: string;
}

export interface StewardApplicationItem {
  id: string;
  status: string;
  motivation: string;
  experience: string;
  documentsUrl: string | null;
  rejectReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    role: string;
  };
  reviewedBy: { id: string; fullName: string } | null;
}

export interface PlotParty {
  id: string;
  fullName: string;
  email: string;
  hectaresOwned?: number;
}

export interface AdminPlot {
  id: string;
  name: string;
  hectares: number;
  centerLat: number;
  centerLng: number;
  species: string | null;
  status: string;
  plantingDate: string | null;
  createdAt: string;
  treeCount: number;
  healthyCount: number;
  monitoringCount: number;
  atRiskCount: number;
  investors?: PlotParty[];
  stewards?: PlotParty[];
  investorCount?: number;
  stewardCount?: number;
  hasBoundary?: boolean;
  fillColor?: string;
}

export interface AdminInvestment {
  id: string;
  investor: { id: string; fullName: string; email: string };
  plot: { id: string; name: string; hectares: number };
  hectaresOwned: number;
  amountPaid: number | null;
  investedAt: string;
}

export interface AdminTree {
  id: string;
  tag: string;
  species: string;
  plot: string;
  plotId: string;
  status: string;
  lat: number;
  lng: number;
  height: number | null;
  soilMoisture: number | null;
  lastMeasuredAt: string | null;
  updatedBy: string | null;
  owners: PlotParty[];
}

export interface AdminVisit {
  id: string;
  steward: string;
  stewardPhoto: string | null;
  plot: string;
  plotId: string;
  tree: string | null;
  treeSpecies: string | null;
  visitedAt: string;
  lat: number;
  lng: number;
  accuracyM: number | null;
  notes: string | null;
  healthScore: number | null;
  syncStatus: string;
  photoCount: number;
  photos: string[];
  plotOwners: PlotParty[];
}

export interface MapPlot {
  id: string;
  name: string;
  centerLat: number;
  centerLng: number;
  hectares: number;
  boundaryGeojson: unknown;
  status: string;
  species: string | null;
  treeCount: number;
  healthyCount: number;
  monitoringCount: number;
  atRiskCount: number;
  fillColor: string;
  investors: Array<{ fullName: string; email: string; hectaresOwned: number }>;
}

export interface MapTree {
  id: string;
  tag: string;
  plotId: string;
  plot: string;
  lat: number;
  lng: number;
  status: string;
  species: string;
  height: number | null;
  soilMoisture: number | null;
  ageYears: number | null;
  plantedAt: string | null;
  lastMeasuredAt: string | null;
  updatedBy: string | null;
  owners: Array<{ fullName: string; hectaresOwned: number }>;
  photoUrl: string | null;
}

export interface AuthResponse {
  user: { id: string; email: string; fullName: string; role: string };
  tokens: { accessToken: string; refreshToken: string; expiresAt: string };
}

let refreshInFlight: Promise<string | null> | null = null;

function redirectToLogin() {
  clearAdminSession();
  if (!window.location.pathname.startsWith("/login")) {
    window.location.href = "/login";
  }
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getAdminRefreshToken();
  if (!refreshToken) return null;

  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return null;

  const auth = data as AuthResponse;
  setAdminSession(auth.tokens.accessToken, auth.tokens.refreshToken, auth.user);
  return auth.tokens.accessToken;
}

async function refreshAccessTokenOnce(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = refreshAccessToken().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function request<T>(path: string, token: string, options: RequestInit = {}, retried = false): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  });
  const data = await response.json().catch(() => ({}));

  if (response.status === 401 && !retried) {
    const newToken = await refreshAccessTokenOnce();
    if (!newToken) {
      redirectToLogin();
      throw new Error("Session expired. Please sign in again.");
    }
    return request(path, newToken, options, true);
  }

  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Request failed");
  return data as T;
}

/** Returns a valid access token, refreshing if needed. */
export async function getValidAdminToken(): Promise<string | null> {
  const token = getAdminToken();
  if (!token) return null;
  return token;
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Login failed");
  return data as AuthResponse;
}

export const api = {
  getDashboard: (token: string) =>
    request<{ stats: DashboardStats; needsAttention: AttentionItem[]; recentActivity: ActivityItem[] }>(
      "/admin/stats",
      token,
    ),
  getInvestorInvites: (token: string) => request<{ invites: InvestorInvite[] }>("/admin/investor-invites", token),
  createInvestorInvite: (token: string, email: string, label?: string) =>
    request<{ invite: InvestorInvite }>("/admin/investor-invites", token, {
      method: "POST",
      body: JSON.stringify({ email, label }),
    }),
  getStewards: (token: string, params?: { page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    const suffix = qs.toString() ? `?${qs}` : "";
    return request<{ stewards: StewardAccount[]; pagination: PaginationMeta }>(`/admin/stewards${suffix}`, token);
  },
  createStewardAccount: (
    token: string,
    body: {
      fullName: string;
      email: string;
      password: string;
      phone?: string;
      label?: string;
      profileImage?: string;
    },
  ) =>
    request<{ steward: StewardAccount & { label: string | null } }>("/admin/stewards", token, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getUsers: (token: string, params?: { role?: string; search?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.role) qs.set("role", params.role);
    if (params?.search) qs.set("search", params.search);
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    const suffix = qs.toString() ? `?${qs}` : "";
    return request<{ users: AdminUser[]; pagination: PaginationMeta }>(`/admin/users${suffix}`, token);
  },
  updateUserStatus: (token: string, userId: string, status: "ACTIVE" | "SUSPENDED") =>
    request<{ user: AdminUser }>(`/admin/users/${userId}/status`, token, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  getStewardApplications: (token: string, status?: string) => {
    const suffix = status ? `?status=${encodeURIComponent(status)}` : "";
    return request<{ applications: StewardApplicationItem[] }>(
      `/admin/steward-applications${suffix}`,
      token,
    );
  },
  reviewStewardApplication: (
    token: string,
    id: string,
    body: { status: "APPROVED" | "REJECTED"; rejectReason?: string },
  ) =>
    request<{ application: StewardApplicationItem }>(`/admin/steward-applications/${id}`, token, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  getInvestors: (token: string) =>
    request<{ investors: Array<{ id: string; fullName: string; email: string }> }>("/admin/investors", token),
  getPlots: (token: string) => request<{ plots: AdminPlot[] }>("/admin/plots", token),
  createPlot: (
    token: string,
    body: {
      name: string;
      hectares: number;
      centerLat: number;
      centerLng: number;
      species?: string;
      status?: string;
    },
  ) => request<{ plot: AdminPlot }>("/admin/plots", token, { method: "POST", body: JSON.stringify(body) }),
  getInvestments: (token: string) => request<{ investments: AdminInvestment[] }>("/admin/investments", token),
  createInvestment: (
    token: string,
    body: { investorId: string; plotId: string; hectaresOwned: number; amountPaid?: number },
  ) =>
    request<{ investment: AdminInvestment }>("/admin/investments", token, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getTrees: (token: string, params?: { plotId?: string; status?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.plotId) qs.set("plotId", params.plotId);
    if (params?.status) qs.set("status", params.status);
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    const suffix = qs.toString() ? `?${qs}` : "";
    return request<{ trees: AdminTree[]; pagination: PaginationMeta }>(`/admin/trees${suffix}`, token);
  },
  getVisits: (token: string, params?: { page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    const suffix = qs.toString() ? `?${qs}` : "";
    return request<{ visits: AdminVisit[]; pagination: PaginationMeta }>(`/admin/visits${suffix}`, token);
  },
  getMapData: (token: string) =>
    request<{ plots: MapPlot[]; trees: MapTree[] }>("/admin/map", token),
  getPlantDoctorScans: async (token: string, status?: string) => {
    const qs = status ? `?status=${status}` : "";
    const data = await request<{ scans: PlantDoctorScanItem[] }>(
      `/plant-doctor/admin/scans${qs}`,
      token,
    );
    return data.scans;
  },
  labelPlantDoctorScan: (
    token: string,
    id: string,
    body: { labelStatus: "CONFIRMED" | "CORRECTED" | "REJECTED"; confirmedSpecies?: string; confirmedDiseases?: string[] },
  ) =>
    request<{ scan: PlantDoctorScanItem }>(`/plant-doctor/admin/scans/${id}/label`, token, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
};

export interface PlantDoctorScanItem {
  id: string;
  foliagePhotoUrl: string;
  barkPhotoUrl: string | null;
  speciesCommon: string;
  speciesScientific: string;
  speciesConfidence: number;
  speciesUncertain: boolean;
  healthScore: number;
  healthStatus: string;
  diseases: unknown;
  labelStatus: string;
  confirmedSpecies: string | null;
  confirmedDiseases: unknown;
  labeledAt: string | null;
  createdAt: string;
  user?: { id: string; fullName: string; email: string };
}

export const adminApi = {
  ...api,
  getPlantDoctorScans: (status?: string) => {
    const token = getAdminToken();
    if (!token) throw new Error("Not authenticated");
    return api.getPlantDoctorScans(token, status);
  },
  labelPlantDoctorScan: (
    id: string,
    body: { labelStatus: "CONFIRMED" | "CORRECTED" | "REJECTED"; confirmedSpecies?: string; confirmedDiseases?: string[] },
  ) => {
    const token = getAdminToken();
    if (!token) throw new Error("Not authenticated");
    return api.labelPlantDoctorScan(token, id, body);
  },
};

// Legacy named exports for existing views
export const getDashboard = api.getDashboard;
export const getInvestorInvites = api.getInvestorInvites;
export const createInvestorInvite = api.createInvestorInvite;
export const getStewards = api.getStewards;
export const createStewardAccount = api.createStewardAccount;
