import { router } from "expo-router";

export interface TreeScanContext {
  treeId?: string;
  treeTag?: string;
  plotId?: string;
}

function scanParams(context?: TreeScanContext): Record<string, string> {
  const params: Record<string, string> = {};
  if (context?.treeId) params.treeId = context.treeId;
  if (context?.treeTag) params.treeTag = context.treeTag;
  if (context?.plotId) params.plotId = context.plotId;
  return params;
}

/** Open Dr Juan mode picker, optionally linked to a registered tree. */
export function openTreeCheck(context?: TreeScanContext): void {
  router.push({
    pathname: "/(app)/tree-check",
    params: scanParams(context),
  });
}

/** Start live camera scan for a specific tree (pass treeId + treeTag from tree record). */
export function openTreeScan(context?: TreeScanContext): void {
  router.push({
    pathname: "/(app)/tree-scan",
    params: { ...scanParams(context), twoStep: "1" },
  });
}

export function openTreeUpload(context?: TreeScanContext): void {
  router.push({
    pathname: "/(app)/tree-upload",
    params: scanParams(context),
  });
}

export function openScanHistory(context?: TreeScanContext): void {
  router.push({
    pathname: "/(app)/scan-history",
    params: scanParams(context),
  });
}
