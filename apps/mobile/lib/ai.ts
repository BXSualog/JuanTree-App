import Constants from "expo-constants";
import { fetch as expoFetch } from "expo/fetch";
import { File } from "expo-file-system";

const AI_PORT = 8000;

function getDevAiUrl(): string | undefined {
  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri) return undefined;
  const host = hostUri.split(":")[0];
  if (!host || host === "localhost" || host === "127.0.0.1") return undefined;
  return `http://${host}:${AI_PORT}`;
}

const AI_URL =
  (Constants.expoConfig?.extra?.aiUrl as string | undefined) ??
  process.env.EXPO_PUBLIC_AI_URL ??
  getDevAiUrl() ??
  `http://localhost:${AI_PORT}`;

export type ScanHealthStatus = "healthy" | "monitoring" | "at_risk";
export type ScanSeverity = "none" | "mild" | "moderate" | "severe";
export type ScanErrorCode = "NOT_A_TREE" | "ANALYSIS_FAILED" | "LOW_CONFIDENCE";

export interface ScanSpecies {
  common: string;
  scientific: string;
  family: string;
  confidence: number;
  isFragranceSpecies: boolean;
  notes: string;
  uncertain?: boolean;
}

export interface ScanDimensions {
  heightM: number;
  dbhCm: number;
  canopyWidthM: number;
  estimatedAgeYears: number;
  confidence: number;
}

export interface ScanHealth {
  score: number;
  status: ScanHealthStatus;
  summary: string;
}

export interface ScanLeafSignature {
  greenRatio: number;
  yellowRatio: number;
  brownRatio: number;
  darkRatio: number;
  foliageDensity: number;
  textureVariance: number;
  brightness: number;
  vegetationRatio?: number;
  skyRatio?: number;
}

export interface ScanDisease {
  key: string;
  name: string;
  category: string;
  severity: ScanSeverity;
  confidence: number;
  summary: string;
  recommendation: string;
  symptoms?: string[];
  treatmentSteps?: string[];
  clinicalNote?: string | null;
}

export interface ScanTreePart {
  key: string;
  label: string;
  confidence: number;
}

export interface TreeScanResult {
  species: ScanSpecies;
  treePart?: ScanTreePart;
  dimensions: ScanDimensions;
  health: ScanHealth;
  leafSignature: ScanLeafSignature;
  diseases: ScanDisease[];
  recommendations: string[];
  clinicalNote?: string | null;
  fieldObservations?: {
    symptoms: string[];
    notes: string;
    observedAt: string;
  };
}

export class TreeScanError extends Error {
  code: ScanErrorCode;

  constructor(code: ScanErrorCode, message: string) {
    super(message);
    this.name = "TreeScanError";
    this.code = code;
  }
}

function parseErrorDetail(detail: unknown): { code: ScanErrorCode; message: string } {
  if (typeof detail === "object" && detail !== null) {
    const obj = detail as { code?: string; message?: string };
    if (obj.code === "NOT_A_TREE" && typeof obj.message === "string") {
      return { code: "NOT_A_TREE", message: obj.message };
    }
    if (typeof obj.message === "string") {
      return { code: "ANALYSIS_FAILED", message: obj.message };
    }
  }
  if (typeof detail === "string") {
    const lower = detail.toLowerCase();
    if (lower.includes("not a tree")) {
      return { code: "NOT_A_TREE", message: detail };
    }
    return { code: "ANALYSIS_FAILED", message: detail };
  }
  return { code: "ANALYSIS_FAILED", message: "Analysis failed." };
}

/**
 * Upload captured tree photo(s) to the Python AI service.
 * Optional barkUri for two-step Aquilaria confirmation flow.
 */
export async function analyzeTreeImage(
  uri: string,
  options?: { barkUri?: string },
): Promise<TreeScanResult> {
  const form = new FormData();
  appendImageField(form, "image", uri);

  if (options?.barkUri) {
    appendImageField(form, "bark_image", options.barkUri);
  }

  const response = await expoFetch(`${AI_URL}/analyze/tree`, {
    method: "POST",
    body: form,
    headers: { Accept: "application/json" },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const { code, message } = parseErrorDetail(data?.detail);
    throw new TreeScanError(code, message);
  }
  return normalizeTreeScanResult(data);
}

function normalizeTreeScanResult(data: unknown): TreeScanResult {
  const raw = data as TreeScanResult & { recommendations?: string[] | string };
  const rawRecommendations = raw.recommendations as string[] | string | undefined;
  const recommendations = Array.isArray(rawRecommendations)
    ? rawRecommendations.filter((rec): rec is string => typeof rec === "string")
    : typeof rawRecommendations === "string" && rawRecommendations.trim()
      ? [rawRecommendations]
      : [];

  return {
    ...raw,
    diseases: Array.isArray(raw.diseases) ? raw.diseases : [],
    recommendations,
  };
}

export function getAiBaseUrl(): string {
  return AI_URL;
}

export interface AiServiceHealth {
  ok: boolean;
  speciesModels: boolean;
  diseaseModel: boolean;
  treePartModel: boolean;
  version?: string;
}

/** Verify Dr Juan AI service is reachable and ML models are loaded. */
export async function checkAiServiceHealth(): Promise<AiServiceHealth> {
  try {
    const response = await expoFetch(`${AI_URL}/health`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return {
        ok: false,
        speciesModels: false,
        diseaseModel: false,
        treePartModel: false,
      };
    }
    const data = (await response.json()) as {
      ml?: {
        version?: string;
        species_a1_loaded?: boolean;
        species_a2_loaded?: boolean;
        disease_loaded?: boolean;
        tree_part_loaded?: boolean;
      };
    };
    const ml = data.ml ?? {};
    const speciesModels = Boolean(ml.species_a1_loaded || ml.species_a2_loaded);
    return {
      ok: true,
      speciesModels,
      diseaseModel: Boolean(ml.disease_loaded),
      treePartModel: Boolean(ml.tree_part_loaded),
      version: ml.version,
    };
  } catch {
    return {
      ok: false,
      speciesModels: false,
      diseaseModel: false,
      treePartModel: false,
    };
  }
}

function appendImageField(form: FormData, field: string, uri: string) {
  const file = new File(uri);
  if (!file.exists) {
    throw new TreeScanError("ANALYSIS_FAILED", "Image file is missing.");
  }

  const ext = uri.split(".").pop()?.split("?")[0]?.toLowerCase();
  const filename =
    ext === "png" ? "tree.png" : ext === "webp" ? "tree.webp" : "tree.jpg";

  form.append(field, file, filename);
}

export function isLowConfidenceSpecies(result: TreeScanResult): boolean {
  return Boolean(result.species.uncertain) || result.species.confidence < 0.55;
}

export function isNotATreeError(error: unknown): error is TreeScanError {
  return error instanceof TreeScanError && error.code === "NOT_A_TREE";
}

export interface AnalysisGateResult {
  passed: boolean;
  isTree: boolean;
  confidence: number;
  qualityIssues: string[];
}

/** Lightweight server gate: tree presence + exposure/blur hints before full analysis. */
export async function runAnalysisGate(uri: string): Promise<AnalysisGateResult> {
  const form = new FormData();
  appendImageField(form, "image", uri);

  const response = await expoFetch(`${AI_URL}/analyze/gate`, {
    method: "POST",
    body: form,
    headers: { Accept: "application/json" },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const { message } = parseErrorDetail(data?.detail);
    throw new TreeScanError("ANALYSIS_FAILED", message);
  }

  return {
    passed: Boolean(data.passed),
    isTree: Boolean(data.isTree),
    confidence: typeof data.confidence === "number" ? data.confidence : 0.5,
    qualityIssues: Array.isArray(data.qualityIssues) ? data.qualityIssues : [],
  };
}
