/**
 * Maps steward inoculation API candidates (+ recent events) into UI profiles.
 */

import type { TreeStatus } from "@aquillarai/shared";
import {
  PHASE_LABELS,
  isUrgent,
  type HealthStatus,
  type InoculationPhase,
  type InoculationTreeProfile,
} from "../constants/inoculationAI";
import type { ApiInoculationCandidate, ApiInoculationEvent } from "./api";

const HEALTH_SCORE: Record<HealthStatus, number> = {
  healthy: 90,
  monitoring: 82,
  at_risk: 55,
};

function mapHealthStatus(status: TreeStatus): HealthStatus {
  if (status === "AT_RISK" || status === "DEAD") return "at_risk";
  if (status === "MONITORING") return "monitoring";
  return "healthy";
}

function mapResinPhase(phase: string | null | undefined): InoculationPhase {
  switch (phase) {
    case "ACTIVE_INDUCTION":
      return "active";
    case "POST_INOCULATION":
      return "post";
    case "EXTRACTION_READY":
      return "harvest";
    case "PRE_INOCULATION":
    default:
      return "pre";
  }
}

function formatInoculationDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function candidateToInoculationProfile(
  candidate: ApiInoculationCandidate,
  lastEvent?: ApiInoculationEvent | null,
): InoculationTreeProfile {
  const healthStatus = mapHealthStatus(candidate.healthStatus);
  const phase = lastEvent ? mapResinPhase(lastEvent.resinPhase) : "pre";
  const urgent = candidate.urgent && phase === "pre";

  return {
    treeId: candidate.treeId,
    displayId: candidate.tag,
    plot: candidate.plot,
    phase,
    windowOpen: urgent ? "This week" : phase === "pre" ? "Upcoming" : "—",
    daysTil: urgent ? 7 : phase === "pre" ? 45 : 999,
    healthScore: HEALTH_SCORE[healthStatus],
    healthStatus,
    dbhCm: candidate.dbhCm,
    ageYears: candidate.ageYears,
    lastInoculation: lastEvent ? formatInoculationDate(lastEvent.performedAt) : undefined,
    hasActiveDisease: healthStatus === "at_risk",
  };
}

export function buildStewardInoculationTrees(
  candidates: ApiInoculationCandidate[],
  inoculations: ApiInoculationEvent[] = [],
): InoculationTreeProfile[] {
  const latestByTree = new Map<string, ApiInoculationEvent>();
  for (const event of inoculations) {
    const existing = latestByTree.get(event.treeId);
    if (!existing || existing.performedAt < event.performedAt) {
      latestByTree.set(event.treeId, event);
    }
  }

  return candidates
    .map((candidate) =>
      candidateToInoculationProfile(candidate, latestByTree.get(candidate.treeId)),
    )
    .sort((a, b) => a.daysTil - b.daysTil);
}

export function searchStewardInoculationTrees(
  trees: InoculationTreeProfile[],
  query: string,
): InoculationTreeProfile[] {
  const q = query.trim().toLowerCase();
  if (!q) return trees;
  return trees.filter(
    (tree) =>
      tree.treeId.toLowerCase().includes(q) ||
      tree.displayId?.toLowerCase().includes(q) ||
      tree.plot.toLowerCase().includes(q) ||
      PHASE_LABELS[tree.phase].toLowerCase().includes(q),
  );
}

export function getStewardInoculationTreeById(
  trees: InoculationTreeProfile[],
  treeId: string,
): InoculationTreeProfile | undefined {
  const normalized = treeId.trim().toLowerCase();
  return trees.find((tree) => tree.treeId.toLowerCase() === normalized);
}

export function getStewardInoculationUrgentCount(trees: InoculationTreeProfile[]): number {
  return trees.filter((tree) => isUrgent(tree)).length;
}
