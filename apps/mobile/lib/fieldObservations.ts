import type { TreeScanResult } from "./ai";

export interface FieldObservations {
  symptoms: string[];
  notes: string;
  observedAt: string;
}

export const FIELD_SYMPTOM_OPTIONS = [
  { key: "yellowing", label: "Yellowing / chlorosis" },
  { key: "brown_spots", label: "Brown spots or necrosis" },
  { key: "wilting", label: "Wilting or drooping" },
  { key: "pests_visible", label: "Visible pests or honeydew" },
  { key: "dark_film", label: "Dark sooty film on leaves" },
  { key: "sparse_canopy", label: "Thin or sparse canopy" },
  { key: "wounds", label: "Wounds or inoculation site" },
] as const;

export function emptyFieldObservations(): FieldObservations {
  return { symptoms: [], notes: "", observedAt: new Date().toISOString() };
}

export function normalizeSymptoms(symptoms: unknown): string[] {
  return Array.isArray(symptoms)
    ? symptoms.filter((key): key is string => typeof key === "string")
    : [];
}

export function hasFieldObservations(obs: FieldObservations): boolean {
  const symptoms = normalizeSymptoms(obs.symptoms);
  return symptoms.length > 0 || obs.notes.trim().length > 0;
}

export function mergeFieldObservations(
  result: TreeScanResult,
  observations?: FieldObservations,
): TreeScanResult {
  if (!observations || !hasFieldObservations(observations)) return result;

  const symptoms = normalizeSymptoms(observations.symptoms);
  const summary = symptoms.length
    ? `Steward observed: ${symptoms.join(", ")}`
    : undefined;
  const baseRecommendations = Array.isArray(result.recommendations)
    ? result.recommendations.filter((rec): rec is string => typeof rec === "string")
    : typeof result.recommendations === "string" && result.recommendations.trim()
      ? [result.recommendations]
      : [];

  return {
    ...result,
    fieldObservations: { ...observations, symptoms },
    recommendations: summary ? [...baseRecommendations, summary] : baseRecommendations,
  };
}

export function observationSummary(obs: FieldObservations): string[] {
  const lines: string[] = [];
  for (const key of normalizeSymptoms(obs.symptoms)) {
    const opt = FIELD_SYMPTOM_OPTIONS.find((o) => o.key === key);
    if (opt) lines.push(opt.label);
  }
  if (obs.notes.trim()) lines.push(obs.notes.trim());
  return lines;
}
