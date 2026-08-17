/**
 * Bridge Plant Doctor scan results to Inoculation AI eligibility heuristics.
 */

import type { TreeScanResult } from "./ai";
import type {
  EligibilityCheck,
  InoculationAssessment,
  InoculationTreeProfile,
} from "../constants/inoculationAI";
import { buildAssessment, COMPOUND_PREP } from "../constants/inoculationAI";

function isAquilariaScan(result: TreeScanResult): boolean {
  const common = result.species.common.toLowerCase();
  const scientific = result.species.scientific.toLowerCase();
  return (
    common.includes("agarwood") ||
    common.includes("aquilaria") ||
    scientific.includes("aquilaria")
  );
}

export function scanToInoculationProfile(result: TreeScanResult): InoculationTreeProfile {
  const hasActiveDisease =
    result.diseases.some((d) => d.severity === "moderate" || d.severity === "severe") ||
    result.health.status === "at_risk";

  return {
    treeId: "SCAN",
    plot: "Field scan",
    phase: "pre",
    windowOpen: "Next eligible window",
    daysTil: 14,
    healthScore: result.health.score,
    healthStatus: result.health.status,
    dbhCm: result.dimensions.dbhCm,
    ageYears: result.dimensions.estimatedAgeYears,
    hasActiveDisease,
  };
}

export function buildScanInoculationAssessment(
  result: TreeScanResult,
): InoculationAssessment & { checks: EligibilityCheck[]; isAquilaria: boolean } {
  if (!isAquilariaScan(result)) {
    return {
      isAquilaria: false,
      eligible: false,
      resinSuccessPct: 0,
      compoundPrep: COMPOUND_PREP,
      urgency: "wait",
      recommendation:
        "Inoculation guidance applies to Aquilaria (agarwood) only. This scan was not identified as Aquilaria.",
      protocolSteps: [],
      checks: [],
    };
  }

  const profile = scanToInoculationProfile(result);
  const assessment = buildAssessment(profile);
  const checks: EligibilityCheck[] = [
    {
      label: "Aquilaria species identified",
      passed: true,
      detail: `${result.species.common} (${Math.round(result.species.confidence * 100)}% confidence)`,
    },
    {
      label: "Minimum DBH (≥ 10 cm)",
      passed: profile.dbhCm >= 10,
      detail: `${profile.dbhCm.toFixed(1)} cm estimated from photo`,
    },
    {
      label: "Health score (≥ 80)",
      passed: profile.healthScore >= 80,
      detail: `${profile.healthScore}/100 — ${
        profile.healthStatus === "at_risk"
          ? "intensive care"
          : profile.healthStatus === "monitoring"
            ? "due care"
            : "healthy"
      }`,
    },
    {
      label: "No severe disease flags",
      passed: !profile.hasActiveDisease,
      detail: profile.hasActiveDisease
        ? "Resolve moderate/severe symptoms before inoculation"
        : "No blocking conditions from this scan",
    },
  ];

  return {
    ...assessment,
    checks,
    isAquilaria: true,
  };
}

export function isAquilariaScanResult(result: TreeScanResult): boolean {
  return isAquilariaScan(result);
}
