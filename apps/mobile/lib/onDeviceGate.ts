/**
 * On-device capture gate for Dr Juan — blocks bad frames before upload.
 * Uses file-size check locally, then ai-service /analyze/gate for quality + tree presence.
 */

import { File } from "expo-file-system";
import { runAnalysisGate } from "./ai";

export type GateFailureCode =
  | "NOT_A_TREE"
  | "TOO_DARK"
  | "TOO_BRIGHT"
  | "TOO_BLURRY"
  | "FILE_TOO_SMALL"
  | "GATE_UNAVAILABLE";

export interface OnDeviceGateResult {
  passed: boolean;
  confidence: number;
  issues: string[];
  code?: GateFailureCode;
}

const MIN_FILE_BYTES = 8_000;

function readFileBytes(uri: string): number {
  const file = new File(uri);
  return file.exists ? file.size : 0;
}

function mapQualityIssueToCode(issue: string): GateFailureCode | undefined {
  const lower = issue.toLowerCase();
  if (lower.includes("not a tree") || lower.includes("not tree")) return "NOT_A_TREE";
  if (lower.includes("dark")) return "TOO_DARK";
  if (lower.includes("overexposed") || lower.includes("bright")) return "TOO_BRIGHT";
  if (lower.includes("blur")) return "TOO_BLURRY";
  return undefined;
}

/**
 * Run gate checks before uploading to ai-service for full analysis.
 */
export async function runOnDeviceGate(uri: string): Promise<OnDeviceGateResult> {
  try {
    const fileBytes = readFileBytes(uri);

    if (fileBytes < MIN_FILE_BYTES) {
      return {
        passed: false,
        confidence: 0.1,
        issues: ["Image file is too small or corrupt. Capture again."],
        code: "FILE_TOO_SMALL",
      };
    }

    try {
      const gate = await runAnalysisGate(uri);
      if (!gate.passed) {
        const issues =
          gate.qualityIssues.length > 0
            ? gate.qualityIssues
            : gate.isTree
              ? ["Image quality check failed. Retake in better light with a steady hand."]
              : [
                  "The object in this image is not a tree. Frame visible foliage or trunk.",
                ];
        const code = gate.isTree
          ? mapQualityIssueToCode(issues[0] ?? "") ?? "GATE_UNAVAILABLE"
          : "NOT_A_TREE";
        return {
          passed: false,
          confidence: gate.confidence,
          issues,
          code,
        };
      }
      return { passed: true, confidence: gate.confidence, issues: [] };
    } catch {
      // AI service unreachable — allow upload; full analysis will surface errors
      return { passed: true, confidence: 0.5, issues: [] };
    }
  } catch {
    return {
      passed: true,
      confidence: 0.5,
      issues: [],
    };
  }
}

export function gateFailureMessage(result: OnDeviceGateResult): string {
  return result.issues.join(" ");
}
