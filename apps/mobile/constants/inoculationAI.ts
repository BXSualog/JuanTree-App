/**
 * Inoculation AI — Aquilaria per-tree assessor data and heuristics.
 * Demo profiles aligned with species-aquilaria upcoming windows.
 */

export type InoculationPhase = "pre" | "active" | "post" | "resin" | "harvest";

export type HealthStatus = "healthy" | "monitoring" | "at_risk";

export type Urgency = "ready" | "soon" | "wait" | "monitor";

export interface InoculationTreeProfile {
  treeId: string;
  /** User scan label, e.g. Agarwood · #A1B2C */
  displayId?: string;
  speciesName?: string;
  scanImageId?: string;
  scanPhotoUri?: string;
  barkPhotoUri?: string;
  scanEntryId?: string;
  scanTreeTag?: string;
  plot: string;
  phase: InoculationPhase;
  windowOpen: string;
  daysTil: number;
  healthScore: number;
  healthStatus: HealthStatus;
  dbhCm: number;
  ageYears: number;
  lastInoculation?: string;
  resinProbability?: number;
  hasActiveDisease: boolean;
}

export interface EligibilityCheck {
  label: string;
  passed: boolean;
  detail: string;
}

export interface ProtocolStep {
  step: number;
  title: string;
  body: string;
}

export interface InoculationAssessment {
  eligible: boolean;
  resinSuccessPct: number;
  recommendation: string;
  protocolSteps: ProtocolStep[];
  compoundPrep: string;
  urgency: Urgency;
}

export const PHASE_LABELS: Record<InoculationPhase, string> = {
  pre: "Pre-Inoculation",
  active: "Active Inoculation",
  post: "Post-Inoculation",
  resin: "Resin Development",
  harvest: "Harvest Ready",
};

export const COMPOUND_PREP =
  "Phialophora parasitica compound @ 40 mg/mL — prepare fresh batch within 24 h of field application.";

const STANDARD_PROTOCOL: ProtocolStep[] = [
  {
    step: 1,
    title: "Site preparation",
    body: "Confirm tree ID and GPS tag. Clear drill zone of loose bark; sanitize tools with 70% ethanol.",
  },
  {
    step: 2,
    title: "Drill wound",
    body: "Drill 4–6 cm into trunk at breast height, angled slightly upward. One primary point per induction cycle.",
  },
  {
    step: 3,
    title: "Inoculate",
    body: "Inject Phialophora parasitica compound (40 mg/mL) into wound until slight back-pressure. Do not overflow.",
  },
  {
    step: 4,
    title: "Seal and label",
    body: "Seal wound with plantation wax plug. Attach dated inoculation tag with batch ID and steward initials.",
  },
  {
    step: 5,
    title: "Log in AquillarAi",
    body: "Record tree ID, compound batch, drill depth, and weather conditions for traceability.",
  },
  {
    step: 6,
    title: "Follow-up",
    body: "Re-inspect at 30 and 90 days. Monitor for resin darkening and absence of secondary infection.",
  },
];

export const INOCULATION_TREES: InoculationTreeProfile[] = [
  {
    treeId: "AQ-047",
    plot: "Plot B – Sector 2",
    phase: "pre",
    windowOpen: "Jun 28",
    daysTil: 16,
    healthScore: 88,
    healthStatus: "healthy",
    dbhCm: 14.2,
    ageYears: 4.1,
    hasActiveDisease: false,
  },
  {
    treeId: "AQ-103",
    plot: "Plot A – Sector 1",
    phase: "pre",
    windowOpen: "Jul 2",
    daysTil: 20,
    healthScore: 91,
    healthStatus: "healthy",
    dbhCm: 16.8,
    ageYears: 4.5,
    hasActiveDisease: false,
  },
  {
    treeId: "AQ-019",
    plot: "Plot C – Sector 4",
    phase: "pre",
    windowOpen: "Jul 14",
    daysTil: 32,
    healthScore: 74,
    healthStatus: "monitoring",
    dbhCm: 11.5,
    ageYears: 3.8,
    hasActiveDisease: true,
  },
  {
    treeId: "AQ-214",
    plot: "Plot A – Sector 3",
    phase: "active",
    windowOpen: "—",
    daysTil: 999,
    healthScore: 85,
    healthStatus: "healthy",
    dbhCm: 18.1,
    ageYears: 5.2,
    lastInoculation: "Mar 15, 2026",
    hasActiveDisease: false,
  },
  {
    treeId: "AQ-088",
    plot: "Plot B – Sector 1",
    phase: "post",
    windowOpen: "—",
    daysTil: 999,
    healthScore: 92,
    healthStatus: "healthy",
    dbhCm: 19.4,
    ageYears: 6.0,
    lastInoculation: "Jan 8, 2026",
    resinProbability: 76,
    hasActiveDisease: false,
  },
];

const URGENT_WINDOW_DAYS = 21;

export function getUrgentCount(): number {
  return INOCULATION_TREES.filter(
    (t) => t.phase === "pre" && t.daysTil <= URGENT_WINDOW_DAYS,
  ).length;
}

export function getTreeById(treeId: string): InoculationTreeProfile | undefined {
  return INOCULATION_TREES.find(
    (t) => t.treeId.toLowerCase() === treeId.trim().toLowerCase(),
  );
}

export function searchTrees(query: string): InoculationTreeProfile[] {
  const q = query.trim().toLowerCase();
  const sorted = [...INOCULATION_TREES].sort((a, b) => a.daysTil - b.daysTil);
  if (!q) return sorted;
  return sorted.filter(
    (t) =>
      t.treeId.toLowerCase().includes(q) ||
      t.plot.toLowerCase().includes(q) ||
      PHASE_LABELS[t.phase].toLowerCase().includes(q),
  );
}

export function isUrgent(tree: InoculationTreeProfile): boolean {
  return tree.phase === "pre" && tree.daysTil <= URGENT_WINDOW_DAYS;
}

export function buildEligibilityChecks(
  tree: InoculationTreeProfile,
): EligibilityCheck[] {
  return [
    {
      label: "Minimum age (≥ 3 years)",
      passed: tree.ageYears >= 3,
      detail: `${tree.ageYears.toFixed(1)} years recorded`,
    },
    {
      label: "Trunk DBH (≥ 8 cm)",
      passed: tree.dbhCm >= 8,
      detail: `${tree.dbhCm} cm at breast height`,
    },
    {
      label: "Health score (≥ 80)",
      passed: tree.healthScore >= 80,
      detail: `${tree.healthScore}/100 — ${
        tree.healthStatus === "at_risk"
          ? "intensive care"
          : tree.healthStatus === "monitoring"
            ? "due care"
            : "healthy"
      }`,
    },
    {
      label: "No active disease flags",
      passed: !tree.hasActiveDisease,
      detail: tree.hasActiveDisease
        ? "Active stress or disease detected — resolve before inoculation"
        : "No blocking conditions",
    },
  ];
}

function estimateResinSuccess(tree: InoculationTreeProfile, eligible: boolean): number {
  if (tree.resinProbability != null) return tree.resinProbability;
  if (!eligible) return Math.max(35, tree.healthScore - 20);
  let base = 72 + Math.round((tree.healthScore - 80) * 0.8);
  if (tree.dbhCm >= 15) base += 4;
  if (tree.ageYears >= 4.5) base += 3;
  return Math.min(94, base);
}

export function buildAssessment(tree: InoculationTreeProfile): InoculationAssessment {
  const checks = buildEligibilityChecks(tree);
  const eligible = checks.every((c) => c.passed);
  const resinSuccessPct = estimateResinSuccess(tree, eligible);

  if (tree.phase === "harvest") {
    return {
      eligible: true,
      resinSuccessPct: tree.resinProbability ?? 90,
      compoundPrep: COMPOUND_PREP,
      urgency: "monitor",
      recommendation:
        "Extraction window is approaching. Coordinate harvest team and resin grade sampling. Do not apply new inoculation.",
      protocolSteps: [
        {
          step: 1,
          title: "Harvest coordination",
          body: "Schedule extraction within the optimal commercial window. Confirm CITES and chain-of-custody documentation.",
        },
        ...STANDARD_PROTOCOL.slice(4),
      ],
    };
  }

  if (tree.phase === "resin") {
    return {
      eligible: true,
      resinSuccessPct,
      compoundPrep: COMPOUND_PREP,
      urgency: "monitor",
      recommendation:
        "Resin development is active. Monitor oleoresin fill and chromone index monthly. Do not re-inoculate until the current cycle completes.",
      protocolSteps: [
        {
          step: 1,
          title: "Monitor resin proxies",
          body: "Photograph wound zone monthly. Track darkening and saturation without disturbing the seal.",
        },
        {
          step: 2,
          title: "Next assessment",
          body: "Schedule follow-up in 90 days or sooner if canopy health drops below 80%.",
        },
      ],
    };
  }

  if (tree.phase === "post") {
    return {
      eligible: true,
      resinSuccessPct,
      compoundPrep: COMPOUND_PREP,
      urgency: "monitor",
      recommendation:
        "Post-inoculation phase — inoculation complete. Monitor resin response and canopy vigor. Next structured check in 90 days.",
      protocolSteps: [
        {
          step: 1,
          title: "Wound inspection",
          body: "Verify seal integrity and absence of secondary infection at the inoculation site.",
        },
        {
          step: 2,
          title: "Resin tracking",
          body: "Log visual resin darkening proxies. Compare against plantation baseline in Crop Intelligence.",
        },
      ],
    };
  }

  if (tree.phase === "active") {
    return {
      eligible: true,
      resinSuccessPct,
      compoundPrep: COMPOUND_PREP,
      urgency: "monitor",
      recommendation:
        "Tree is under active Phialophora parasitica protocol. Maintain current compound schedule — do not re-drill or apply a second induction in this cycle.",
      protocolSteps: [
        {
          step: 1,
          title: "Maintain protocol",
          body: "Follow the original inoculation plan. Avoid additional wounding until the cycle completes.",
        },
        ...STANDARD_PROTOCOL.slice(5),
      ],
    };
  }

  // pre-inoculation
  if (!eligible) {
    return {
      eligible: false,
      resinSuccessPct,
      compoundPrep: COMPOUND_PREP,
      urgency: "wait",
      recommendation:
        "Delay inoculation until eligibility criteria are met. Address health stress and confirm DBH/age thresholds before preparing compound.",
      protocolSteps: [
        {
          step: 1,
          title: "Stabilize tree health",
          body: "Run Tree Scan and follow the detected-condition guidance for any flagged issues.",
        },
        {
          step: 2,
          title: "Re-assess in 2–4 weeks",
          body: "Return when health score reaches ≥ 80 and active disease flags are cleared.",
        },
      ],
    };
  }

  if (tree.daysTil <= URGENT_WINDOW_DAYS) {
    return {
      eligible: true,
      resinSuccessPct,
      compoundPrep: COMPOUND_PREP,
      urgency: "ready",
      recommendation: `Inoculation window opens in ${tree.daysTil} days (${tree.windowOpen}). Prepare Phialophora parasitica compound at 40 mg/mL and schedule field application within the window.`,
      protocolSteps: STANDARD_PROTOCOL,
    };
  }

  return {
    eligible: true,
    resinSuccessPct,
    compoundPrep: COMPOUND_PREP,
    urgency: "soon",
    recommendation: `Tree is eligible but the optimal window is ${tree.daysTil} days away (${tree.windowOpen}). Pre-stage compound supplies; avoid inoculating outside the recommended window.`,
    protocolSteps: STANDARD_PROTOCOL,
  };
}

export const URGENCY_LABELS: Record<Urgency, string> = {
  ready: "Window open soon",
  soon: "Eligible — wait for window",
  wait: "Not yet eligible",
  monitor: "Monitor phase",
};
