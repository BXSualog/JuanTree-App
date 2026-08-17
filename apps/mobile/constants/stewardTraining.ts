/**
 * Steward training library + guided field checklists (offline content).
 */

import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export interface TrainingChecklistItem {
  id: string;
  label: string;
  detail: string;
}

export interface TrainingModule {
  id: string;
  title: string;
  summary: string;
  category: "inoculation" | "health" | "measurement";
  durationMin: number;
  icon: IoniconName;
  tint: string;
  iconColor: string;
  objectives: string[];
  checklist: TrainingChecklistItem[];
  photoTips: string[];
}

export const TRAINING_MODULES: TrainingModule[] = [
  {
    id: "inoculation-technique",
    title: "Inoculation technique",
    summary: "Standard Aquilaria induction protocol — site prep through logging.",
    category: "inoculation",
    durationMin: 12,
    icon: "flask-outline",
    tint: "#FDECEA",
    iconColor: "#D93025",
    objectives: [
      "Confirm tree eligibility before drilling",
      "Apply compound at 40 mg/mL without overflow",
      "Seal, label, and log the event in AquillarAi",
    ],
    checklist: [
      {
        id: "ino-1",
        label: "Verify tree tag and GPS",
        detail: "Match physical tag to the Inoculation AI / tree lookup record.",
      },
      {
        id: "ino-2",
        label: "Sanitize tools",
        detail: "Wipe bit and injector with 70% ethanol between trees.",
      },
      {
        id: "ino-3",
        label: "Drill wound at breast height",
        detail: "4–6 cm depth, slight upward angle, one primary point per cycle.",
      },
      {
        id: "ino-4",
        label: "Inject compound",
        detail: "Fill until slight back-pressure; do not overflow the wound.",
      },
      {
        id: "ino-5",
        label: "Seal and attach dated tag",
        detail: "Wax plug + batch ID and steward initials on the tag.",
      },
      {
        id: "ino-6",
        label: "Log inoculation in app",
        detail: "Record GPS, batch, method, and optional photo via Inoculation AI.",
      },
    ],
    photoTips: [
      "Capture wound site before and after sealing (same framing).",
      "Include the tree tag in at least one frame for chain of custody.",
      "Avoid flash glare on wet compound; step back if needed.",
    ],
  },
  {
    id: "health-scouting",
    title: "Health scouting checklist",
    summary: "Guided diagnostic pass for canopy, trunk, and ground symptoms.",
    category: "health",
    durationMin: 8,
    icon: "medkit-outline",
    tint: "#EDE9FE",
    iconColor: "#7C3AED",
    objectives: [
      "Score tree health consistently (1–5)",
      "Flag intensive-care trees for follow-up",
      "Capture standardized symptom photos for Dr. Juan",
    ],
    checklist: [
      {
        id: "hs-1",
        label: "Canopy vigor",
        detail: "Note leaf density, yellowing, or dieback across the crown.",
      },
      {
        id: "hs-2",
        label: "Trunk and bark",
        detail: "Check cracks, lesions, resin bleed, and insect galleries.",
      },
      {
        id: "hs-3",
        label: "Root / soil zone",
        detail: "Observe waterlogging, erosion, and competing vegetation.",
      },
      {
        id: "hs-4",
        label: "Pest / disease symptoms",
        detail: "Record spots, wilting, or fungal signs; run Dr. Juan if unsure.",
      },
      {
        id: "hs-5",
        label: "Assign health score",
        detail: "1 = poor, 5 = excellent. Log via Quick visit or Measure tree.",
      },
      {
        id: "hs-6",
        label: "Escalate if at risk",
        detail: "Notify investors via plot messages when status is intensive care.",
      },
    ],
    photoTips: [
      "Take one wide canopy shot and one close-up of the symptom.",
      "Keep the same lighting direction for before/after comparisons.",
      "Include a hand or ruler for scale on lesion photos when safe.",
    ],
  },
  {
    id: "measurement-consistency",
    title: "Measurement consistency",
    summary: "Repeatable height, DBH, canopy, and soil moisture capture.",
    category: "measurement",
    durationMin: 10,
    icon: "resize-outline",
    tint: "#E0F4EF",
    iconColor: "#2D9E7E",
    objectives: [
      "Measure DBH at breast height every visit",
      "Record soil moisture on the 1–5 scale",
      "Sync queued visits with batch sync when back online",
    ],
    checklist: [
      {
        id: "mc-1",
        label: "Confirm GPS ≤ 50 m",
        detail: "Wait for an open-sky fix before logging measurements.",
      },
      {
        id: "mc-2",
        label: "Confirm you are inside the plot",
        detail: "Stay within the plot boundary when the map polygon is defined.",
      },
      {
        id: "mc-3",
        label: "Measure DBH at 1.3 m",
        detail: "Same height and side of trunk as the previous visit when possible.",
      },
      {
        id: "mc-4",
        label: "Record height and canopy",
        detail: "Use the Measure tree tool; avoid estimating without a reference.",
      },
      {
        id: "mc-5",
        label: "Soil moisture level",
        detail: "Probe or observe at the drip line; score 1 (dry) to 5 (saturated).",
      },
      {
        id: "mc-6",
        label: "Photo optional but preferred",
        detail: "One framed trunk photo helps audit diameter claims later.",
      },
    ],
    photoTips: [
      "Frame the DBH tape or caliper against the trunk when practical.",
      "Keep the camera level; avoid extreme wide-angle distortion.",
      "Upload while online, or queue the visit for batch sync.",
    ],
  },
];

export function getTrainingModule(id: string): TrainingModule | undefined {
  return TRAINING_MODULES.find((module) => module.id === id);
}

export const TRAINING_CATEGORY_LABELS: Record<TrainingModule["category"], string> = {
  inoculation: "Inoculation",
  health: "Health scouting",
  measurement: "Measurement",
};
